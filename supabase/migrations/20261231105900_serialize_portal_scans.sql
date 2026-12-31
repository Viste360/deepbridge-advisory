-- The scanner starts a separate ClamAV process for each HTTP request. One
-- expiring lease covers all portal functions, including concurrent deployments.
create table public.portal_scan_lease (
  singleton boolean primary key default true check(singleton),
  owner_id uuid,
  expires_at timestamptz,
  evidence_id uuid
);
insert into public.portal_scan_lease(singleton) values(true);

-- Only IDs are queued. Paths are read from the original pending submission.
create table public.portal_evidence_scans (
  submission_id uuid primary key references public.compliance_submissions(id) on delete cascade,
  attempts integer not null default 0,
  due_at timestamptz not null default now()
);
create index portal_evidence_scans_due on public.portal_evidence_scans(due_at);
alter table public.portal_scan_lease enable row level security;
alter table public.portal_evidence_scans enable row level security;
revoke all on public.portal_scan_lease,public.portal_evidence_scans from public,anon,authenticated;
grant select,update on public.portal_scan_lease to service_role;
grant select,insert,update,delete on public.portal_evidence_scans to service_role;

create function public.queue_portal_evidence_scan() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if current_user='service_role' and new.status='uploaded' and new.malware_scan_status='pending'
     and new.superseded_at is null then
    insert into public.portal_evidence_scans(submission_id) values(new.id) on conflict do nothing;
  end if;
  return new;
end; $$;
create trigger queue_portal_evidence_scan after insert on public.compliance_submissions
  for each row execute function public.queue_portal_evidence_scan();

-- Recover uploads already awaiting a callback. Never rescan a rejected or
-- superseded document, or a file outside the consultant's requirement folder.
insert into public.portal_evidence_scans(submission_id)
  select s.id from public.compliance_submissions s
  join public.consultant_compliance_requirements r on r.id=s.requirement_id and r.consultant_id=s.consultant_id
  where s.status='uploaded' and s.malware_scan_status='pending' and s.superseded_at is null
    and s.storage_path ~ ('^'||s.consultant_id||'/'||s.requirement_id||'/[0-9a-f-]{36}[.](pdf|jpg|jpeg|png)$')
  on conflict do nothing;

create function public.claim_portal_scan(pick_evidence boolean)
returns table(lease_id uuid,submission_id uuid,storage_path text)
language plpgsql security invoker set search_path='' as $$
declare
  candidate uuid;
  path text;
  owner uuid:=gen_random_uuid();
begin
  perform 1 from public.portal_scan_lease l where l.singleton
    and (l.owner_id is null or l.expires_at<=clock_timestamp()) for update skip locked;
  if not found then return; end if;
  if pick_evidence then
    -- A callback can succeed even if its caller times out.
    delete from public.portal_evidence_scans q using public.compliance_submissions s
      where q.submission_id=s.id and (s.status<>'uploaded' or s.malware_scan_status<>'pending' or s.superseded_at is not null);
    select s.id,s.storage_path into candidate,path from public.portal_evidence_scans q
      join public.compliance_submissions s on s.id=q.submission_id
      join public.consultant_compliance_requirements r on r.id=s.requirement_id and r.consultant_id=s.consultant_id
      where q.due_at<=clock_timestamp() and s.status='uploaded' and s.malware_scan_status='pending'
        and s.superseded_at is null
        and s.storage_path ~ ('^'||s.consultant_id||'/'||s.requirement_id||'/[0-9a-f-]{36}[.](pdf|jpg|jpeg|png)$')
      order by q.due_at,s.uploaded_at,q.submission_id limit 1 for update of q skip locked;
    if not found then return; end if;
    update public.portal_evidence_scans q set attempts=q.attempts+1 where q.submission_id=candidate;
  end if;
  update public.portal_scan_lease set owner_id=owner,evidence_id=candidate,
    expires_at=clock_timestamp()+interval '320 seconds' where singleton;
  return query select owner,candidate,path;
end; $$;

create function public.release_portal_scan(lease uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare
  candidate uuid;
begin
  update public.portal_scan_lease set owner_id=null,expires_at=null
    where singleton and owner_id=lease returning evidence_id into candidate;
  if not found then return 'stale'; end if;
  if candidate is null then return 'released'; end if;
  if exists(select from public.compliance_submissions s where s.id=candidate and s.status='uploaded'
            and s.malware_scan_status='pending' and s.superseded_at is null) then
    -- Only the authenticated callback can clear a file. Back off independently
    -- for a missing verdict so one failed upload cannot block later submissions.
    update public.portal_evidence_scans q set due_at=clock_timestamp()+
      make_interval(mins=>least(60,1<<least(6,q.attempts-1))) where q.submission_id=candidate;
    return 'retry';
  end if;
  delete from public.portal_evidence_scans q where q.submission_id=candidate;
  return 'finished';
end; $$;

revoke all on function public.queue_portal_evidence_scan(), public.claim_portal_scan(boolean),
  public.release_portal_scan(uuid) from public,anon,authenticated;
grant execute on function public.claim_portal_scan(boolean), public.release_portal_scan(uuid) to service_role;
