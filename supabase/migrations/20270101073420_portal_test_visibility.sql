-- Narrow, explicit markers. A genuine QA / UAT role, a zero rate, an inactive
-- status and words such as "test engineer" must never classify someone as QA.
create schema if not exists portal_visibility;
revoke all on schema portal_visibility from public, anon;
grant usage on schema portal_visibility to authenticated, service_role;

create or replace function portal_visibility.tagged(value text)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select coalesce(value, '') ~* '^[[:space:]]*(db[-_](qa|test)([-_. :/]|$)|\[(db-qa|test)\]|test[ _-]+only([: _.-]|$)|qa[ _-]+((archive|consultant|mobile( talent)?|onboarding|portal)[ _-]+)?[a-z]?[0-9a-f]{6,}([ ._-]|$))';
$$;

create or replace function portal_visibility.test_email(value text)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select btrim(coalesce(value, '')) ~* '([.](invalid|test)|@example[.](com|org|net)|[+]db-qa([-._][^@]+)?@[^@]+|[+](qa|test|e2e)[a-z0-9_.-]*@deepbridgeadvisory[.](co[.]uk|com))$';
$$;

revoke all on function portal_visibility.tagged(text), portal_visibility.test_email(text) from public, anon;
grant execute on function portal_visibility.tagged(text), portal_visibility.test_email(text) to authenticated, service_role;

-- Filter before totals, pagination and shortlist processing. The registration,
-- consent, duplicate handling, retention and explicit removal paths stay intact.
create or replace function portal_visibility.test_candidate(candidate public.network_profiles)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select portal_visibility.tagged(candidate.name)
      or portal_visibility.test_email(candidate.email)
      or portal_visibility.tagged(candidate.message);
$$;
revoke all on function portal_visibility.test_candidate(public.network_profiles) from public, anon, authenticated;
grant execute on function portal_visibility.test_candidate(public.network_profiles) to service_role;

create or replace function public.manage_network_profiles(payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  result jsonb;
  selected_ref text := coalesce(payload->>'opportunity', '');
begin
  if payload->>'action' = 'remove' then
    delete from public.network_profiles where id = (payload->>'id')::uuid;
    return jsonb_build_object('ok', found);
  elsif payload->>'action' = 'shortlist' then
    update public.network_profiles n set shortlisted = (payload->>'selected')::boolean
      where id = (payload->>'id')::uuid and expires_at > now()
        and not portal_visibility.test_candidate(n);
    return jsonb_build_object('ok', found);
  elsif payload->>'action' is distinct from 'search' then
    raise exception 'Unknown network operation';
  end if;

  if (payload ? 'opportunity' and jsonb_typeof(payload->'opportunity') <> 'string')
    or (selected_ref <> '' and not exists (
      select 1 from public.network_opportunities where reference = selected_ref
    )) then
    raise exception 'Invalid opportunity filter';
  end if;

  with matches as (
    select * from public.network_profiles n
    where n.expires_at > now()
      and not portal_visibility.test_candidate(n)
      and (payload->>'role' = '' or n.roles @> array[payload->>'role'])
      and (selected_ref = '' or exists (
        select 1 from public.network_profile_opportunities i
        where i.profile_id = n.id and i.opportunity_reference = selected_ref
      ))
      and (payload->>'language' = '' or payload->>'language' = any(n.languages))
      and (payload->>'availability' = '' or n.availability = payload->>'availability')
      and (not (payload->>'shortlisted')::boolean or n.shortlisted)
      and (payload->>'query' = '' or
           strpos(lower(concat_ws(' ', n.name, n.email, n.location, n.message, n.other_role, n.other_languages)), lower(payload->>'query')) > 0
           or n.roles && array(select jsonb_array_elements_text(payload->'matchingRoles'))
           or exists (
             select 1 from public.network_profile_opportunities i
             where i.profile_id = n.id and strpos(lower(i.opportunity_reference), lower(payload->>'query')) > 0
           ))
  ), items as (
    select id, name, email, location as "currentLocation", roles, other_role as "otherRole",
      languages, other_languages as "otherLanguages", availability, mode, linkedin, message,
      language, consent_version as "consentVersion", registered_at as "registeredAt",
      expires_at as "expiresAt", shortlisted,
      array(
        select i.opportunity_reference from public.network_profile_opportunities i
        where i.profile_id = matches.id order by i.opportunity_reference
      ) as opportunities
    from matches order by registered_at desc, id
    limit 20 offset (payload->>'page')::int * 20
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'profiles', coalesce((select jsonb_agg(items order by "registeredAt" desc, id) from items), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.manage_network_profiles(jsonb) from public, anon, authenticated;
grant execute on function public.manage_network_profiles(jsonb) to service_role;
