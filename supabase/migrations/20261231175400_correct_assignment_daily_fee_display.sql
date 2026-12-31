-- Drop only a complete zero fractional part. TRIM treats its argument as a
-- set of characters, so it also removed significant zeros from whole amounts.
create or replace view public.portal_assignment_summary
with (security_invoker = true)
as
select
  a.id,
  a.title,
  a.programme,
  customer.legal_name as customer_name,
  end_customer.legal_name as end_customer_name,
  a.primary_location,
  a.start_date,
  a.expected_end_display,
  a.onsite_expectation,
  concat(
    case a.currency when 'EUR' then '€' else a.currency || ' ' end,
    regexp_replace(a.daily_rate::text, '[.]00$', ''),
    ' per day'
  ) as daily_rate_display,
  a.trial_period,
  a.notice_terms,
  a.accommodation_terms,
  a.travel_terms,
  a.contact_name,
  a.contact_role,
  a.contact_email
from public.assignments a
left join public.organisations customer on customer.id = a.customer_organisation_id
left join public.organisations end_customer on end_customer.id = a.end_customer_organisation_id;
