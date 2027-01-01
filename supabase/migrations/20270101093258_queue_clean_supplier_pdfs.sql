-- Apply after the worker understands supplier sources. Keep our current
-- job leases, file reservations and verified content deduplication.
alter table public.portal_drive_jobs
  drop constraint portal_drive_jobs_category_check,
  add constraint portal_drive_jobs_category_check
    check (category in ('contract','agreement','timesheet','supplier')),
  add constraint portal_drive_jobs_supplier_check
    check (category <> 'supplier' or (artifact = 'source' and sheet is null
      and expected_sha256 is not null and expected_sha256 ~ '^[0-9a-f]{64}$'));

-- Submission and scan verdicts are written by the portal service. A failed
-- scan may be retried. Only the transition to a clean submission is eligible.
create function public.queue_supplier_drive_file() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.portal_drive_jobs(category,record_id,artifact,storage_path,expected_sha256)
    values ('supplier',new.id,'source',new.storage_path,new.content_sha256)
    on conflict (category,record_id,artifact,storage_path) do nothing;
  return new;
end; $$;
revoke all on function public.queue_supplier_drive_file() from public,anon,authenticated;
grant execute on function public.queue_supplier_drive_file() to service_role;

create trigger queue_supplier_drive_file
  after update of scan_status, status on public.supplier_service_records
  for each row when (
    new.status='submitted' and new.scan_status='clean'
    and (old.status is distinct from new.status or old.scan_status is distinct from new.scan_status)
    and new.scanned_at is not null and new.submitted_at is not null
    and new.content_sha256 is not null and new.mime_type='application/pdf'
  ) execute function public.queue_supplier_drive_file();

-- Attribute the existing verified receipt to the supplier PDF, separately
-- from weekly approvals. Preserve the existing permissions and job protocol.
create or replace function public.finish_portal_drive_job(job_id uuid,lease uuid,digest text,failure text default null)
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
      case j.category when 'contract' then 'contract_version' when 'agreement' then 'signature_envelope'
        when 'supplier' then 'supplier_service_record' else 'timesheet' end,
      j.record_id::text,jsonb_build_object('artifact',j.artifact,'drive_file_id',f.file_id,'sha256',digest));
  return true;
end; $$;
revoke all on function public.finish_portal_drive_job(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.finish_portal_drive_job(uuid,uuid,text,text) to service_role;
