-- Keep project interests separate from general specialisms and contracted assignments.
create table public.network_opportunities (
  reference text primary key check (reference ~ '^[A-Z0-9]+(-[A-Z0-9]+)+$'),
  role_id text not null check (role_id ~ '^[a-z0-9-]+$'),
  title_en text not null check (length(trim(title_en)) > 0),
  title_de text not null check (length(trim(title_de)) > 0)
);

create table public.network_profile_opportunities (
  profile_id uuid not null references public.network_profiles(id) on delete cascade,
  opportunity_reference text not null references public.network_opportunities(reference) on delete cascade,
  primary key (profile_id, opportunity_reference)
);
create index network_profile_opportunities_by_reference
  on public.network_profile_opportunities (opportunity_reference, profile_id);

alter table public.network_opportunities enable row level security;
alter table public.network_profile_opportunities enable row level security;
revoke all on public.network_opportunities, public.network_profile_opportunities
  from public, anon, authenticated, service_role;
grant select on public.network_opportunities to service_role;
grant select, insert on public.network_profile_opportunities to service_role;

insert into public.network_opportunities (reference, role_id, title_en, title_de) values
  ('DB-AUTO-01', 'planning', 'Planning Transformation Lead', 'Teilprojektleitung Produktionsplanung'),
  ('DB-AUTO-02', 'quality', 'Quality Transformation Lead', 'Teilprojektleitung Qualitätsmanagement'),
  ('DB-AUTO-03', 'lean', 'Process Excellence Lead', 'Teilprojektleitung Prozessoptimierung'),
  ('DB-AUTO-04', 'pmo', 'PMO & Transformation Manager', 'PMO-Manager – Transformation'),
  ('DB-AUTO-05', 'bi', 'BI Analyst – Power BI & SAP', 'BI-Analyst – Power BI & SAP'),
  ('DB-AUTO-06', 'scm', 'Supply Chain Transformation Lead', 'Teilprojektleitung Supply Chain');

-- An unauthenticated repeat request must never change a profile, extend consent or
-- disclose whether that email is registered. Edits are verified by the team.
create or replace function public.register_network_profile(payload jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  requested jsonb := coalesce(payload->'opportunities', '[]'::jsonb);
  new_profile_id uuid;
begin
  -- The previous form did not cover project interests. Allow it only for general signups.
  if payload->'consent' is distinct from 'true'::jsonb
    or (payload->>'consentVersion' is distinct from 'network-1.1'
      and (payload->>'consentVersion' is distinct from 'network-1.0' or requested <> '[]'::jsonb)) then
    raise exception 'Profile consent required';
  end if;
  -- Check the entire selection before attempting the insert, even on repeat signups.
  if jsonb_typeof(requested) <> 'array' then
    raise exception 'Invalid opportunity selection';
  end if;
  if jsonb_array_length(requested) > (select count(*) from public.network_opportunities)
    or exists (
      select 1 from jsonb_array_elements(requested) as choice(value)
      where jsonb_typeof(choice.value) <> 'string'
        or not exists (
          select 1 from public.network_opportunities o where o.reference = (choice.value #>> '{}')
        )
    ) then
    raise exception 'Invalid opportunity selection';
  end if;

  delete from public.network_profiles where expires_at <= now();
  insert into public.network_profiles (
    name, email, location, roles, other_role, languages, other_languages, availability,
    mode, linkedin, message, language, consent_version
  ) values (
    payload->>'name', lower(trim(payload->>'email')), payload->>'currentLocation',
    array(select jsonb_array_elements_text(payload->'roles')), payload->>'otherRole',
    array(select jsonb_array_elements_text(payload->'languages')), payload->>'otherLanguages',
    payload->>'availability', payload->>'mode', payload->>'linkedin', payload->>'message',
    payload->>'language', payload->>'consentVersion'
  ) on conflict (email) do nothing returning id into new_profile_id;

  -- Only link interests to the row created by this request, in the same transaction.
  if new_profile_id is not null then
    insert into public.network_profile_opportunities (profile_id, opportunity_reference)
      select distinct new_profile_id, ref from jsonb_array_elements_text(requested) as choice(ref);
  end if;
end;
$$;

-- Server-side filtering and pagination keep the rest of the database off the device.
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
    update public.network_profiles set shortlisted = (payload->>'selected')::boolean
      where id = (payload->>'id')::uuid and expires_at > now();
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

revoke all on function public.register_network_profile(jsonb) from public, anon, authenticated;
revoke all on function public.manage_network_profiles(jsonb) from public, anon, authenticated;
grant execute on function public.register_network_profile(jsonb) to service_role;
grant execute on function public.manage_network_profiles(jsonb) to service_role;
