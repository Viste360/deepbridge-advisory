-- Marketing-site introductions are independent of contracted consultants and portal accounts.
create table public.network_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 140),
  email text not null unique check (email = lower(trim(email)) and char_length(email) between 5 and 254),
  location text not null check (char_length(location) between 1 and 140),
  roles text[] not null check (cardinality(roles) between 1 and 3),
  other_role text not null default '' check (char_length(other_role) <= 120),
  languages text[] not null check (cardinality(languages) between 1 and 6 and languages <@ array['en','de','es','fr','it','other']),
  other_languages text not null default '' check (char_length(other_languages) <= 100),
  availability text not null check (availability in ('now','month','quarter','later')),
  mode text not null check (mode in ('flexible','onsite','hybrid','remote')),
  linkedin text not null default '' check (char_length(linkedin) <= 500),
  message text not null default '' check (char_length(message) <= 1800),
  language text not null check (language in ('en','de','es')),
  consent_version text not null check (char_length(consent_version) > 0),
  registered_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 months'),
  shortlisted boolean not null default false
);
create index network_profiles_registered on public.network_profiles (registered_at desc, id);
create index network_profiles_expiry on public.network_profiles (expires_at);
create index network_profiles_roles on public.network_profiles using gin(roles);

alter table public.network_profiles enable row level security;
revoke all on table public.network_profiles from public, anon, authenticated, service_role;
grant select, insert, delete, update(shortlisted) on public.network_profiles to service_role;

-- An unauthenticated repeat request must never change a profile, extend consent or
-- disclose whether that email is registered. Edits are verified by the team.
create function public.register_network_profile(payload jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if payload->'consent' is distinct from 'true'::jsonb or payload->>'consentVersion' is distinct from 'network-1.0' then
    raise exception 'Profile consent required';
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
  ) on conflict (email) do nothing;
end;
$$;

-- Server-side filtering and pagination keep the rest of the database off the device.
create function public.manage_network_profiles(payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  result jsonb;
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

  with matches as (
    select * from public.network_profiles n
    where n.expires_at > now()
      and (payload->>'role' = '' or n.roles @> array[payload->>'role'])
      and (payload->>'language' = '' or payload->>'language' = any(n.languages))
      and (payload->>'availability' = '' or n.availability = payload->>'availability')
      and (not (payload->>'shortlisted')::boolean or n.shortlisted)
      and (payload->>'query' = '' or
           strpos(lower(concat_ws(' ', n.name, n.email, n.location, n.message, n.other_role, n.other_languages)), lower(payload->>'query')) > 0
           or n.roles && array(select jsonb_array_elements_text(payload->'matchingRoles')))
  ), items as (
    select id, name, email, location as "currentLocation", roles, other_role as "otherRole",
      languages, other_languages as "otherLanguages", availability, mode, linkedin, message,
      language, consent_version as "consentVersion", registered_at as "registeredAt",
      expires_at as "expiresAt", shortlisted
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
-- After expiry, entries immediately disappear from search. Purge them daily.
create extension if not exists pg_cron;
select cron.schedule('deepbridge-expire-network-profiles', '17 3 * * *',
  'delete from public.network_profiles where expires_at <= now()');
