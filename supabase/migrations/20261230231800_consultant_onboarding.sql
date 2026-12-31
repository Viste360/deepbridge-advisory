-- Invitation creates a consultant and a standalone checklist, never an engagement.
create or replace function public.handle_portal_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation_record public.portal_invitations;
begin
  select * into invitation_record
  from public.portal_invitations
  where lower(email) = lower(new.email)
    and revoked_at is null
    and accepted_at is null
    and expires_at > now()
  order by invited_at desc
  limit 1
  for update;

  if invitation_record.id is null then
    return new;
  end if;

  insert into public.portal_profiles (
    id,
    email,
    full_name,
    business_name,
    role,
    access_status,
    email_verified_at,
    invited_at
  )
  values (
    new.id,
    new.email,
    invitation_record.full_name,
    invitation_record.business_name,
    invitation_record.role,
    case
      when new.email_confirmed_at is null
      then 'invited'::public.portal_access_status
      else 'active'::public.portal_access_status
    end,
    new.email_confirmed_at,
    invitation_record.invited_at
  )
  on conflict (id) do update
  set email = excluded.email,
      email_verified_at = excluded.email_verified_at,
      access_status = case
        when portal_profiles.access_status = 'revoked' or excluded.email_verified_at is null then portal_profiles.access_status
        else 'active'::public.portal_access_status
      end,
      updated_at = now();

  -- Creating an auth user sends mail. Only the successful sign-in exchange
  -- can acknowledge delivery for that verified email.
  return new;
end;
$$;

create or replace function public.bootstrap_invited_consultant(
  requested_user_id uuid, requested_full_name text, requested_business_name text,
  requested_country_code text default 'DE'
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;
  perform 1 from public.portal_profiles
    where id=requested_user_id and role='consultant' for update;
  if not found then raise exception 'Consultant profile required'; end if;

  insert into public.consultants(user_id,legal_name,business_name,country_code,tax_residency_country_code)
    values(requested_user_id,requested_full_name,requested_business_name,requested_country_code,requested_country_code)
    on conflict(user_id) do update set legal_name=excluded.legal_name,
      business_name=excluded.business_name,updated_at=now();

  -- Re-inviting an existing consultant must preserve their current checklist.
  if exists(select from public.onboarding_tasks where consultant_id=requested_user_id)
     or exists(select from public.consultant_compliance_requirements where consultant_id=requested_user_id)
  then return; end if;
  insert into public.consultant_compliance_requirements(consultant_id,assignment_id,requirement_id,required)
    select requested_user_id,null,id,required_by_default from public.compliance_requirements;

  insert into public.onboarding_tasks (
    consultant_id,
    assignment_id,
    task_key,
    title,
    description,
    internal,
    sort_order
  )
  values
    (requested_user_id, null, 'profile', 'Profile completed', 'Contact and business details supplied.', false, 10),
    (requested_user_id, null, 'agreement', 'Framework Agreement signed', 'Complete the agreement when DeepBridge assigns it.', false, 20),
    (requested_user_id, null, 'sow', 'Statement of Work signed', 'Complete the statement of work once assigned.', false, 30),
    (requested_user_id, null, 'charter', 'Charter acknowledged', 'Complete the Professional Consultant Charter acknowledgement.', false, 40),
    (requested_user_id, null, 'insurance', 'Insurance uploaded', 'Upload current insurance evidence.', false, 50),
    (requested_user_id, null, 'registration', 'Business registration uploaded', 'Upload current business registration evidence.', false, 60),
    (requested_user_id, null, 'tax', 'Tax and VAT details supplied', 'Provide tax and VAT information.', false, 70),
    (requested_user_id, null, 'bank', 'Banking details supplied', 'Upload secure bank confirmation.', false, 80),
    (requested_user_id, null, 'identity', 'Identity document supplied', 'Upload identity evidence.', false, 90),
    (requested_user_id, null, 'systems', 'Customer systems ready', 'DeepBridge will confirm when customer access is ready.', false, 100),
    (requested_user_id, null, 'first-day', 'First day confirmed', 'DeepBridge will confirm final arrival details.', false, 110),
    (requested_user_id, null, 'references-internal', 'References verified', 'Internal DeepBridge check.', true, 120),
    (requested_user_id, null, 'customer-approval-internal', 'Customer approval recorded', 'Internal DeepBridge check.', true, 130),
    (requested_user_id, null, 'documents-internal', 'Identity and registration verified', 'Internal DeepBridge check.', true, 140);
  update public.onboarding_tasks set complete=true,completed_at=now()
    where consultant_id=requested_user_id and assignment_id is null and task_key='profile';
end;
$$;
revoke all on function public.bootstrap_invited_consultant(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.bootstrap_invited_consultant(uuid,text,text,text) to service_role;

-- Attach existing progress on the first explicit project assignment. Do not copy
-- another project's tasks, evidence or assigned documents.
create function public.attach_unassigned_onboarding() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if new.removed_at is not null then return new; end if;
  select user_id into uid from public.consultants where id=new.consultant_id for update;
  update public.consultant_compliance_requirements c set assignment_id=new.assignment_id
    where c.consultant_id=uid and c.assignment_id is null and not exists
    (select from public.consultant_compliance_requirements x where x.consultant_id=uid
      and x.assignment_id=new.assignment_id and x.requirement_id=c.requirement_id);
  update public.onboarding_tasks t set assignment_id=new.assignment_id,updated_at=now()
    where t.consultant_id=uid and t.assignment_id is null and not exists
    (select from public.onboarding_tasks x where x.consultant_id=uid
      and x.assignment_id=new.assignment_id and x.task_key=t.task_key);
  return new;
end;
$$;
revoke all on function public.attach_unassigned_onboarding() from public,anon,authenticated;
create trigger attach_unassigned_onboarding after insert or update of removed_at
on public.assignment_consultants for each row execute function public.attach_unassigned_onboarding();

-- Archive metadata is server-owned. A failed transfer never rolls back the review.
create table public.compliance_drive_archives (
  submission_id uuid primary key references public.compliance_submissions(id) on delete restrict,
  status text not null default 'pending' check(status in ('pending','syncing','synced','failed')),
  file_id text unique,
  sha256 text check(sha256 ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now(),
  check(status <> 'synced' or (file_id is not null and sha256 is not null))
);
alter table public.compliance_drive_archives enable row level security;
revoke all on public.compliance_drive_archives from public,anon,authenticated;
grant select on public.compliance_drive_archives to authenticated;
grant select,insert,update on public.compliance_drive_archives to service_role;
create policy "administrators see compliance archive state" on public.compliance_drive_archives
  for select to authenticated using ((select public.is_portal_admin()));

create or replace view public.portal_compliance_summary
with (security_invoker = true)
as
select
  ccr.id,
  cr.title,
  cr.description,
  ccr.required,
  coalesce(latest.status, 'missing'::public.portal_compliance_status) as status,
  latest.uploaded_at,
  latest.expiry_date,
  latest.administrator_note,
  latest.rejection_reason,
  latest.id as submission_id,
  latest.malware_scan_status,
  cr.sort_order,
  ccr.consultant_id,
  consultant.full_name as consultant_name,
  consultant.email as consultant_email,
  latest.original_filename,
  latest.mime_type,
  latest.size_bytes,
  archive.status as drive_sync_status
from public.consultant_compliance_requirements ccr
join public.compliance_requirements cr on cr.id = ccr.requirement_id
join public.portal_profiles consultant on consultant.id = ccr.consultant_id
left join lateral (
  select cs.*
  from public.compliance_submissions cs
  where cs.requirement_id = ccr.id
    and cs.consultant_id = ccr.consultant_id
    and cs.superseded_at is null
  order by cs.uploaded_at desc, cs.id desc
  limit 1
) latest on true
left join public.compliance_drive_archives archive on archive.submission_id = latest.id;

-- A task is complete only when ALL required evidence in its group is
-- current, clean and accepted. A pending replacement reopens the task.
create function public.refresh_compliance_tasks(person uuid, project uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.onboarding_tasks t where t.consultant_id=person
    and t.assignment_id is not distinct from project
    and t.task_key in ('registration','tax','insurance','identity','bank')
    order by t.id for update;
  with evidence(task_key,slug) as (
    values ('registration','business-registration'),('tax','tax-information'),('tax','vat-confirmation'),
      ('insurance','professional-indemnity'),('insurance','public-liability'),('identity','identity'),('bank','bank-confirmation')
  ), progress as (
    select e.task_key,bool_and(c.waived_at is not null or not c.required or coalesce(
      s.status='accepted' and s.malware_scan_status='clean' and s.reviewed_at is not null and s.reviewer_id is not null
      and (s.expiry_date is null or s.expiry_date >= current_date),false)) as done,
      max(s.reviewed_at) as reviewed
    from evidence e
    join public.compliance_requirements r on r.slug=e.slug
    join public.consultant_compliance_requirements c on c.requirement_id=r.id
      and c.consultant_id=person and c.assignment_id is not distinct from project
    left join lateral (select status,malware_scan_status,reviewed_at,reviewer_id,expiry_date
      from public.compliance_submissions where requirement_id=c.id and consultant_id=person
        and superseded_at is null order by uploaded_at desc,id desc limit 1) s on true
    group by e.task_key
  )
  update public.onboarding_tasks t set complete=p.done,
    completed_at=case when p.done then coalesce(p.reviewed,now()) end,
    completed_by=null,updated_at=now()
  from progress p where t.consultant_id=person and t.assignment_id is not distinct from project
    and t.task_key=p.task_key and t.complete is distinct from p.done;
end;
$$;
revoke all on function public.refresh_compliance_tasks(uuid,uuid) from public,anon,authenticated;
grant execute on function public.refresh_compliance_tasks(uuid,uuid) to service_role;

create function public.track_compliance_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare project uuid;
begin
  select assignment_id into project from public.consultant_compliance_requirements
    where id=new.requirement_id and consultant_id=new.consultant_id;
  if not found then raise exception 'Requirement does not belong to this consultant'; end if;
  if new.status='accepted' and new.malware_scan_status='clean' and new.reviewer_id is not null
    and new.reviewed_at is not null and new.superseded_at is null then
    if exists (select from public.compliance_submissions s where s.requirement_id=new.requirement_id
      and s.consultant_id=new.consultant_id and s.superseded_at is null
      and (s.uploaded_at,s.id) > (new.uploaded_at,new.id)) then
      raise exception 'A newer submission is awaiting review';
    end if;
    insert into public.compliance_drive_archives(submission_id)
      values(new.id) on conflict(submission_id) do nothing;
  end if;
  perform public.refresh_compliance_tasks(new.consultant_id,project);
  return new;
end;
$$;
revoke all on function public.track_compliance_review() from public,anon,authenticated;
create trigger track_compliance_review after insert or update of status,malware_scan_status,expiry_date,superseded_at
  on public.compliance_submissions for each row execute function public.track_compliance_review();

-- Correct progress for existing active consultants, without exporting their old data.
do $$
declare target record;
begin
  for target in select distinct c.consultant_id,c.assignment_id
    from public.consultant_compliance_requirements c join public.portal_profiles p on p.id=c.consultant_id
    join public.compliance_submissions s on s.requirement_id=c.id and s.consultant_id=c.consultant_id
    where p.access_status='active' and s.status='accepted' and s.superseded_at is null
  loop
    perform public.refresh_compliance_tasks(target.consultant_id,target.assignment_id);
  end loop;
end;
$$;
