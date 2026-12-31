-- Only the portal service can inspect or work on the queue. Enqueue in the same
-- transaction as publication or approval, independently of Drive availability.
create table public.portal_drive_files (
  sha256 text primary key check (sha256 ~ '^[0-9a-f]{64}$'),
  file_id text not null unique check (file_id ~ '^[A-Za-z0-9_-]+$'),
  parent_id text not null check (parent_id ~ '^[A-Za-z0-9_-]+$'),
  size_bytes bigint not null check(size_bytes > 0),
  mime_type text not null check(mime_type in ('application/pdf','text/csv')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.portal_drive_jobs (
  id uuid primary key default gen_random_uuid(),
  category text not null check(category in ('contract','agreement','timesheet')),
  record_id uuid not null,
  artifact text not null check(artifact in ('source','final','certificate','csv')),
  storage_path text not null default '',
  expected_sha256 text,
  sheet jsonb,
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_id uuid,
  last_error text,
  sha256 text references public.portal_drive_files(sha256),
  saved_at timestamptz,
  unique (category,record_id,artifact,storage_path),
  check ((category='timesheet' and artifact='csv' and storage_path='') or
         (category<>'timesheet' and artifact<>'csv' and storage_path<>'')),
  check (saved_at is null or sha256 is not null)
);
create index portal_drive_due on public.portal_drive_jobs(next_attempt_at) where saved_at is null;
alter table public.portal_drive_jobs enable row level security;
alter table public.portal_drive_files enable row level security;
revoke all on public.portal_drive_jobs, public.portal_drive_files from public,anon,authenticated;
grant select,insert,update on public.portal_drive_jobs, public.portal_drive_files to service_role;

create function public.queue_contract_drive_files() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.malware_scan_status is distinct from 'clean' or new.locked_at is null then return new; end if;
  if new.drive_source_file_id is null then
    insert into public.portal_drive_jobs(category,record_id,artifact,storage_path,expected_sha256)
    values('contract',new.id,'source',new.source_storage_path,new.content_sha256) on conflict do nothing;
  end if;
  if new.signed_at is not null and new.final_storage_path is not null and new.certificate_storage_path is not null
     and new.final_scan_status='clean' and new.certificate_scan_status='clean' then
    insert into public.portal_drive_jobs(category,record_id,artifact,storage_path)
    select 'contract',new.id,v.artifact,v.path from (values
      ('final',new.final_storage_path,new.drive_final_file_id),
      ('certificate',new.certificate_storage_path,new.drive_certificate_file_id)
    ) v(artifact,path,file_id) where v.file_id is null on conflict do nothing;
    if new.drive_final_file_id is null or new.drive_certificate_file_id is null then
      update public.contract_versions set drive_sync_status='pending',drive_synced_at=null where id=new.id;
    end if;
  end if;
  return new;
end; $$;
create trigger queue_contract_drive_files after insert or update of
  malware_scan_status,locked_at,final_storage_path,certificate_storage_path,signed_at,final_scan_status,certificate_scan_status
  on public.contract_versions for each row execute function public.queue_contract_drive_files();

create function public.queue_agreement_drive_files() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.provider_status='completed' and new.completed_at is not null
    and new.final_scan_status='clean' and new.certificate_scan_status='clean'
    and new.pending_final_storage_path is not null and new.pending_certificate_storage_path is not null then
    insert into public.portal_drive_jobs(category,record_id,artifact,storage_path,expected_sha256)
    values ('agreement',new.id,'final',new.pending_final_storage_path,new.final_content_sha256),
           ('agreement',new.id,'certificate',new.pending_certificate_storage_path,new.certificate_content_sha256)
    on conflict do nothing;
  end if;
  return new;
end; $$;
create trigger queue_agreement_drive_files after insert or update of
  provider_status,completed_at,final_scan_status,certificate_scan_status
  on public.signature_envelopes for each row execute function public.queue_agreement_drive_files();

-- Freeze the same values the portal would put in its CSV at approval. Remove
-- the temporary snapshot after Drive verifies the export.
create function public.queue_timesheet_drive_file() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status='approved' and new.reviewed_at is not null and new.reviewed_by is not null then
    insert into public.portal_drive_jobs(category,record_id,artifact,sheet)
    select 'timesheet',new.id,'csv',jsonb_build_object(
      'consultantName',p.full_name,'assignmentTitle',a.title,'weekStart',new.week_start,
      'status',new.status,'reviewNote',new.review_note,'entries',new.entries)
    from public.portal_profiles p,public.assignments a
    where p.id=new.consultant_id and a.id=new.assignment_id on conflict do nothing;
  end if;
  return new;
end; $$;
create trigger queue_timesheet_drive_file after insert or update of status
  on public.timesheets for each row execute function public.queue_timesheet_drive_file();

-- Serialise folder creation and byte reservations across cron and manual retries.
-- A stopped function loses its lease after six minutes (function limit is five).
create function public.claim_portal_drive_job(requested_version uuid default null)
returns setof public.portal_drive_jobs language plpgsql security invoker set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(473591012) then return; end if;
  if exists (select from public.portal_drive_jobs where saved_at is null
    and lease_id is not null and next_attempt_at>clock_timestamp()) then return; end if;
  return query
    update public.portal_drive_jobs j set attempts=attempts+1,lease_id=gen_random_uuid(),
      next_attempt_at=clock_timestamp()+interval '6 minutes'
    where j.id=(select x.id from public.portal_drive_jobs x where x.saved_at is null
      and (x.next_attempt_at<=clock_timestamp() or (requested_version is not null and x.lease_id is null))
      and (requested_version is null or (x.category='contract' and x.record_id=requested_version))
      order by x.next_attempt_at,x.created_at,case x.artifact when 'source' then 1 when 'final' then 2 else 3 end,x.id
      for update skip locked limit 1)
    returning j.*;
end; $$;

create function public.finish_portal_drive_job(job_id uuid,lease uuid,digest text,failure text default null)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  j public.portal_drive_jobs;
  f public.portal_drive_files;
  v public.contract_versions;
  complete boolean;
begin
  select * into j from public.portal_drive_jobs where id=job_id and lease_id=lease and saved_at is null for update;
  if not found then return false; end if;
  if failure is not null then
    update public.portal_drive_jobs set lease_id=null,last_error=left(failure,80),
      next_attempt_at=clock_timestamp()+make_interval(mins=>least(60,1<<least(6,attempts-1)))
      where id=j.id;
    if j.category='contract' then
      update public.contract_versions set drive_sync_status='failed',drive_synced_at=null where id=j.record_id;
    end if;
    return false;
  end if;
  select * into strict f from public.portal_drive_files where sha256=digest for update;
  if j.expected_sha256 is not null and j.expected_sha256<>digest then raise exception 'Unexpected archive content'; end if;
  update public.portal_drive_files set verified_at=now() where sha256=digest;
  update public.portal_drive_jobs set sha256=digest,lease_id=null,last_error=null,saved_at=now(),sheet=null where id=j.id;
  if j.category='contract' then
    update public.contract_versions set
      drive_source_file_id=case when j.artifact='source' then f.file_id else drive_source_file_id end,
      drive_final_file_id=case when j.artifact='final' then f.file_id else drive_final_file_id end,
      drive_certificate_file_id=case when j.artifact='certificate' then f.file_id else drive_certificate_file_id end
    where id=j.record_id and case j.artifact
      when 'source' then source_storage_path when 'final' then final_storage_path else certificate_storage_path end=j.storage_path
    returning * into strict v;
    complete:=v.drive_source_file_id is not null and
      ((v.signed_at is null and v.pending_final_storage_path is null and v.final_storage_path is null)
       or (v.drive_final_file_id is not null and v.drive_certificate_file_id is not null));
    update public.contract_versions set drive_sync_status=case when complete then 'synced'
      when exists(select from public.portal_drive_jobs where record_id=v.id and category='contract' and saved_at is null and last_error is not null)
      then 'failed' else 'pending' end,drive_synced_at=case when complete then now() end where id=v.id;
  end if;
  insert into public.audit_events(actor_label,action,object_type,object_id,metadata)
    values('DeepBridge archive service','drive_archive_verified',
      case j.category when 'contract' then 'contract_version' when 'agreement' then 'signature_envelope' else 'timesheet' end,
      j.record_id::text,jsonb_build_object('artifact',j.artifact,'drive_file_id',f.file_id,'sha256',digest));
  return true;
end; $$;
revoke all on function public.queue_contract_drive_files(), public.queue_agreement_drive_files(),
  public.queue_timesheet_drive_file(), public.claim_portal_drive_job(uuid),
  public.finish_portal_drive_job(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_portal_drive_job(uuid),
  public.finish_portal_drive_job(uuid,uuid,text,text) to service_role;
