-- These are PostgREST computed fields with an unnamed row argument.
-- They run with the reader's existing permissions, including RLS. Only the
-- working-list queries opt in. Never change stored rows, audit or archive jobs.
create or replace function public.portal_is_test(public.organisations)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).legal_name)
      or portal_visibility.tagged(($1).trading_name);
$$;

create or replace function public.portal_is_test(public.organisation_contacts)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).full_name)
      or portal_visibility.test_email(($1).email);
$$;

create or replace function public.portal_is_test(public.portal_profiles)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).full_name)
      or portal_visibility.tagged(($1).business_name)
      or portal_visibility.test_email(($1).email)
      or exists (
        select 1 from public.consultants c
        left join public.organisations o on o.id = c.organisation_id
        where c.user_id = ($1).id and (
          portal_visibility.tagged(c.legal_name) or portal_visibility.tagged(c.business_name)
          or public.portal_is_test(o)
        )
      );
$$;

create or replace function public.portal_is_test(public.assignments)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).title)
      or portal_visibility.tagged(($1).programme)
      or exists (
        select 1 from public.organisations o
        where o.id in (($1).contracting_organisation_id, ($1).customer_organisation_id,
                       ($1).end_customer_organisation_id)
          and public.portal_is_test(o)
      );
$$;

-- A rehearsal on a genuine project only hides the rehearsal participant and
-- their work. A test project hides its own work, not the consultant's other work.
create or replace function portal_visibility.linked(person uuid, project uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.portal_profiles p
                 where p.id = person and public.portal_is_test(p))
      or exists (select 1 from public.assignments a
                 where a.id = project and public.portal_is_test(a));
$$;

revoke all on function portal_visibility.linked(uuid, uuid) from public, anon;
grant execute on function portal_visibility.linked(uuid, uuid) to authenticated, service_role;

create or replace function public.portal_is_test(public.assignment_consultants)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(
    (select user_id from public.consultants where id = ($1).consultant_id),
    ($1).assignment_id
  );
$$;

create or replace function public.portal_is_test(public.documents)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).title)
      or portal_visibility.tagged(($1).slug);
$$;

create or replace function public.portal_is_test(public.document_versions)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).original_filename)
      or portal_visibility.tagged(($1).version_label)
      or portal_visibility.linked(null, ($1).assignment_id)
      or exists (select 1 from public.documents d
                 where d.id = ($1).document_id and public.portal_is_test(d));
$$;

create or replace function public.portal_is_test(public.assigned_documents)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(($1).consultant_id, ($1).assignment_id)
      or exists (select 1 from public.document_versions v
                 where v.id = ($1).document_version_id and public.portal_is_test(v));
$$;

create or replace function public.portal_is_test(public.onboarding_tasks)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(($1).consultant_id, ($1).assignment_id)
      or portal_visibility.tagged(($1).title);
$$;

create or replace function public.portal_is_test(public.contract_versions)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).original_filename)
      or portal_visibility.tagged(($1).version_label);
$$;

create or replace function public.portal_is_test(public.contracts)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).reference)
      or portal_visibility.tagged(($1).title)
      or portal_visibility.linked(null, ($1).assignment_id)
      or exists (select 1 from public.organisations o
                 where o.id in (($1).owner_organisation_id, ($1).counterparty_organisation_id)
                   and public.portal_is_test(o))
      or exists (select 1 from public.contract_parties p
                 where p.contract_id = ($1).id
                   and (portal_visibility.tagged(p.signatory_name)
                        or portal_visibility.test_email(p.signatory_email)))
      or coalesce((select bool_and(public.portal_is_test(v)) from public.contract_versions v
                   where v.contract_id = ($1).id), false);
$$;

create or replace function public.portal_is_test(public.timesheets)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(($1).consultant_id, ($1).assignment_id)
      or portal_visibility.tagged(($1).review_note)
      or exists (
        select 1 from jsonb_array_elements(($1).entries) entry
        where portal_visibility.tagged(entry->>'notes')
      );
$$;

create or replace function public.portal_is_test(public.supplier_service_records)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(($1).consultant_id, ($1).assignment_id)
      or portal_visibility.tagged(($1).original_filename)
      or portal_visibility.tagged(($1).invoice_reference)
      or portal_visibility.tagged(($1).summary);
$$;

-- Filter the same sources on the consultant and admin snapshot routes.
create or replace function public.portal_is_test(public.portal_assignment_summary)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.linked(null, ($1).id);
$$;

create or replace function public.portal_is_test(public.portal_document_summary)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.assigned_documents d
                 where d.id = ($1).id and public.portal_is_test(d));
$$;

create or replace function public.portal_is_test(public.portal_onboarding_summary)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.onboarding_tasks t
                 where t.id = ($1).id and public.portal_is_test(t));
$$;

create or replace function public.portal_is_test(public.portal_compliance_summary)
returns boolean language sql stable security invoker set search_path = '' as $$
  select portal_visibility.tagged(($1).original_filename)
      or portal_visibility.linked(($1).consultant_id,
        (select r.assignment_id from public.consultant_compliance_requirements r
         where r.id = ($1).id));
$$;

revoke all on function
  public.portal_is_test(public.organisations),
  public.portal_is_test(public.organisation_contacts),
  public.portal_is_test(public.portal_profiles),
  public.portal_is_test(public.assignments),
  public.portal_is_test(public.assignment_consultants),
  public.portal_is_test(public.documents),
  public.portal_is_test(public.document_versions),
  public.portal_is_test(public.assigned_documents),
  public.portal_is_test(public.onboarding_tasks),
  public.portal_is_test(public.contract_versions),
  public.portal_is_test(public.contracts),
  public.portal_is_test(public.timesheets),
  public.portal_is_test(public.supplier_service_records),
  public.portal_is_test(public.portal_assignment_summary),
  public.portal_is_test(public.portal_document_summary),
  public.portal_is_test(public.portal_onboarding_summary),
  public.portal_is_test(public.portal_compliance_summary)
from public, anon, authenticated;
grant execute on function
  public.portal_is_test(public.organisations),
  public.portal_is_test(public.organisation_contacts),
  public.portal_is_test(public.portal_profiles),
  public.portal_is_test(public.assignments),
  public.portal_is_test(public.assignment_consultants),
  public.portal_is_test(public.documents),
  public.portal_is_test(public.document_versions),
  public.portal_is_test(public.assigned_documents),
  public.portal_is_test(public.onboarding_tasks),
  public.portal_is_test(public.contract_versions),
  public.portal_is_test(public.contracts),
  public.portal_is_test(public.timesheets),
  public.portal_is_test(public.supplier_service_records),
  public.portal_is_test(public.portal_assignment_summary),
  public.portal_is_test(public.portal_document_summary),
  public.portal_is_test(public.portal_onboarding_summary),
  public.portal_is_test(public.portal_compliance_summary)
to authenticated, service_role;
