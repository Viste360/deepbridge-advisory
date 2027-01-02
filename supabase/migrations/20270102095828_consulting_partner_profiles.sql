-- Workstream titles change, references and all existing interest links stay intact.
alter table public.network_opportunities add column title_es text check (length(trim(title_es)) > 0);
update public.network_opportunities as o set title_en=w.en, title_de=w.de, title_es=w.es
from (values
  ('DB-AUTO-01','Production planning','Produktionsplanung','Planificación de producción'),
  ('DB-AUTO-02','Quality management','Qualitätsmanagement','Gestión de calidad'),
  ('DB-AUTO-03','Process improvement','Prozessoptimierung','Mejora de procesos'),
  ('DB-AUTO-04','Programme coordination','Programmsteuerung','Coordinación del programa'),
  ('DB-AUTO-05','SAP data and Power BI','SAP-Daten und Power BI','Datos SAP y Power BI'),
  ('DB-AUTO-06','Supply chain and logistics','Lieferkette und Logistik','Cadena de suministro y logística')
) as w(ref,en,de,es) where o.reference=w.ref;
alter table public.network_opportunities alter column title_es set not null;

-- Existing profiles keep their original consent and expiration. No public CV URLs.
alter table public.network_profiles
  add column business_type text check (business_type in ('independent','company','firm')),
  add column business_name text check (char_length(btrim(business_name)) between 1 and 160),
  add column registration_country text check (char_length(btrim(registration_country)) between 1 and 100),
  add column insurance_status text check (insurance_status in ('held','arrange','discuss')),
  add column can_invoice text check (can_invoice in ('yes','no')),
  add constraint network_partner_details check (
    consent_version <> 'network-1.2' or (business_type is not null and business_name is not null
      and registration_country is not null and insurance_status is not null and can_invoice is not null)
  );

-- One immutable PDF per registration. Keeping the CV in a separate private table
-- excludes bytes from every list query and deletes them on withdrawal or expiry.
create table public.network_cvs (
  profile_id uuid primary key references public.network_profiles(id) on delete cascade,
  pdf text,
  state text not null default 'pending' check (state in ('pending','clean','infected','failed')),
  scan_id uuid unique,
  attempts integer not null default 0,
  next_at timestamptz not null default now(),
  scanned_at timestamptz,
  check (case when state in ('pending','clean') then
    pdf is not null and char_length(pdf) <= 2796204 and left(pdf,6)='JVBERi'
      and octet_length(decode(pdf,'base64')) between 10 and 2097152
    else pdf is null end)
);
alter table public.network_cvs enable row level security;
revoke all on public.network_cvs from public, anon, authenticated, service_role;
grant select,insert,update(state,scan_id,attempts,next_at,scanned_at,pdf) on public.network_cvs to service_role;
create policy "Private CV processing" on public.network_cvs for all to service_role using (true) with check (true);

-- A fresh server-generated scan ID per attempt prevents a late verdict from
-- authorising any other document. No named profiles are sent to the scanner.
create function public.claim_network_cv()
returns table(scan_id uuid, pdf text) language plpgsql security invoker set search_path = '' as $$
begin
  update public.network_cvs c set state='failed',pdf=null,scan_id=null
    where c.state='pending' and c.attempts>=4 and c.next_at<=now();
  return query
    update public.network_cvs c set scan_id=gen_random_uuid(),attempts=c.attempts+1,next_at=now()+interval '6 minutes'
    where c.profile_id=(select v.profile_id from public.network_cvs v
      join public.network_profiles p on p.id=v.profile_id
      where v.state='pending' and v.next_at<=now() and p.expires_at>now() and v.attempts<4
      order by v.next_at,v.profile_id for update of v skip locked limit 1)
    returning c.scan_id,c.pdf;
end; $$;
revoke all on function public.claim_network_cv() from public,anon,authenticated;
grant execute on function public.claim_network_cv() to service_role;

create or replace function portal_visibility.test_candidate(candidate public.network_profiles)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select portal_visibility.tagged(candidate.name)
      or portal_visibility.test_email(candidate.email)
      or portal_visibility.tagged(candidate.message)
      or portal_visibility.tagged(candidate.business_name);
$$;

create function public.read_network_cv(requested_profile uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select v.pdf from public.network_cvs v join public.network_profiles n on n.id=v.profile_id
    where n.id=requested_profile and n.expires_at>now() and not portal_visibility.test_candidate(n)
      and v.state='clean' and v.scanned_at is not null;
$$;
revoke all on function public.read_network_cv(uuid) from public,anon,authenticated;
grant execute on function public.read_network_cv(uuid) to service_role;

create or replace function public.register_network_profile(payload jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  requested jsonb := coalesce(payload->'opportunities', '[]'::jsonb);
  new_profile_id uuid;
begin
  -- The previous form did not cover project interests. Allow it only for general signups.
  if payload->'consent' is distinct from 'true'::jsonb
    or (payload->>'consentVersion' is distinct from 'network-1.2'
      and payload->>'consentVersion' is distinct from 'network-1.1'
      and (payload->>'consentVersion' is distinct from 'network-1.0' or requested <> '[]'::jsonb)) then
    raise exception 'Profile consent required';
  end if;
  if payload->>'consentVersion' <> 'network-1.2' then
    if payload ? 'cv' then raise exception 'CV consent required'; end if;
    payload := payload - array['businessType','businessName','registrationCountry','cover','invoice'];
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
    mode, linkedin, message, language, consent_version,
    business_type,business_name,registration_country,insurance_status,can_invoice
  ) values (
    payload->>'name', lower(trim(payload->>'email')), payload->>'currentLocation',
    array(select jsonb_array_elements_text(payload->'roles')), payload->>'otherRole',
    array(select jsonb_array_elements_text(payload->'languages')), payload->>'otherLanguages',
    payload->>'availability', payload->>'mode', payload->>'linkedin', payload->>'message',
    payload->>'language', payload->>'consentVersion',
    payload->>'businessType', payload->>'businessName', payload->>'registrationCountry', payload->>'cover', payload->>'invoice'
  ) on conflict (email) do nothing returning id into new_profile_id;

  -- Only link interests to the row created by this request, in the same transaction.
  if new_profile_id is not null then
    if payload ? 'cv' then
      insert into public.network_cvs(profile_id,pdf) values (new_profile_id,payload->>'cv');
    end if;
    insert into public.network_profile_opportunities (profile_id, opportunity_reference)
      select distinct new_profile_id, ref from jsonb_array_elements_text(requested) as choice(ref);
  end if;
end;
$$;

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
           strpos(lower(concat_ws(' ', n.name, n.email, n.location, n.message, n.other_role, n.other_languages, n.business_name,n.registration_country)), lower(payload->>'query')) > 0
           or n.roles && array(select jsonb_array_elements_text(payload->'matchingRoles'))
           or exists (
             select 1 from public.network_profile_opportunities i
             where i.profile_id = n.id and strpos(lower(i.opportunity_reference), lower(payload->>'query')) > 0
           ))
  ), items as (
    select id, name, email, location as "currentLocation", roles, other_role as "otherRole",
      languages, other_languages as "otherLanguages", availability, mode, linkedin, message,
      language, consent_version as "consentVersion", registered_at as "registeredAt",
      expires_at as "expiresAt", shortlisted, business_type as "businessType", business_name as "businessName",
      registration_country as "registrationCountry", insurance_status as cover, can_invoice as invoice,
      (select state from public.network_cvs cv where cv.profile_id=matches.id) as "cvStatus",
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

-- Storage for a temporary scanner copy only. No user policy or public access.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('partner-cv-scans','partner-cv-scans',false,2097152,array['application/pdf']);
