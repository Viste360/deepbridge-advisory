# Professional network

## Working with the directory

The English, German and Spanish pages share the same role identifiers. The directory is available at `/for-consultants#roles`, `/de/for-consultants#roles` and `/es/for-consultants#roles`. The English and German Opportunities pages describe six consulting roles for the proposed automotive programme in Germany. The audit is expected to take about three months. A subsequent implementation phase depends on the findings. No individual engagement is guaranteed.

## Project interests

On `/opportunities` and `/de/opportunities`, select one or several roles before continuing to the consultant form. Shareable links can carry a comma-separated list such as `?assignments=DB-AUTO-01,DB-AUTO-06`. The form allows edits before consent. No personal information belongs in links. An older `?type=consultant&role=planning` link suggests the corresponding role without registering interest automatically. General network registration remains available without project interests.

In **Talent pool**, use **Project interest** to see professionals who selected a given assignment. Project interests are separate from the one to three specialisms on a profile. A single professional can select all six and appears once per search. A project interest creates no contracted consultant or portal account.

The public labels and identifiers in `shared/opportunities.ts` correspond to the private catalogue in `public.network_opportunities`. For future additions, keep references stable, seed the database before release, add the bilingual project copy and run the catalogue parity tests. The service records one link per selected reference in `public.network_profile_opportunities` in the same transaction as the new profile. Deletion or expiry of a profile removes its links. Repeat registrations cannot overwrite interests.

## Reviewing the network

In the consultant portal, an active administrator can open **Talent pool**. The language selector switches the talent pool between English, German and Spanish. The role filter covers primary and additional roles. Combine it with a working language, availability and a location or skill in the search box. Check the date of registration and confirm availability with the professional. The availability field describes what they reported when they registered.

Select a role and open **Invite people to register** to copy a draft with a direct registration link in the selected language. Leave the role filter empty for a general invitation. Copying sends nothing. Confirm that outreach is appropriate for the intended recipients before sending anything. The local demo uses localhost links. Use the deployed portal for real invitations once the site and database are live.

The shortlist is shared by administrators. Confirm the person's identity, interest and permission to be introduced before sharing details with a client. Registration grants no portal access and creates no contract. The invitation and onboarding process for engaged consultants remains separate.

## Local review

Run `npm run dev -- --host 127.0.0.1 --port 5183`. Enter a fictional profile and open `/login` in the same running preview. Choose **Preview administrator** and then **Talent pool**. The local server holds profiles in a disposable, in-memory PostgreSQL database using PGlite. Registration and management use the actual SQL functions and server-side validation. The loopback demo substitutes for live authentication and rate limiting. All test profiles vanish on restart. Never enter real personal data here. Vite's static production preview does not run Vercel functions.

## Release sequence

1. The agreed profile retention period is 12 months. Keep the consent text, privacy wording and withdrawal mailbox up to date. Review the [ICO recruitment guidance](https://ico.org.uk/media/for-organisations/uk-gdpr-guidance-and-resources/employment/recruitment-and-selection-0-0.pdf) and the [European Commission guidance on data protection principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en) for the applicable context.
2. Use the existing portal Supabase project for the same environment. The table, access controls and scheduled deletion are in `20261230084026_professional_network.sql`. This migration was applied to the live portal as a single transaction. Only apply it to environments where this version is missing. The migration depends on the existing portal rate limiter at runtime and uses pg_cron for deletion. Confirm that the scheduled job `deepbridge-expire-network-profiles` is active. The database excludes expired rows immediately, cleans up on registration and runs a daily purge at 03:17 in the cron scheduler's time zone.
3. Apply the `network_opportunities` migration after the professional network schema and before the new application. It accepts the earlier consent version only without project interests so the previous release can run during deployment.
4. Deploy the site and both Vercel endpoints together after verifying the existing server-only environment variables `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and portal authentication configuration. Never include a service role key in the browser bundle. See [Supabase Data API access controls](https://supabase.com/docs/guides/api/securing-your-api) and [scheduled jobs](https://supabase.com/docs/guides/cron/quickstart).
5. Confirm with a fictional, clearly labelled test entry that an authorised administrator can see, filter, shortlist and delete it. Confirm anonymous and consultant sessions cannot use the management endpoint. General and client enquiries continue to use Formspree. Professional introductions use `POST /api/network` exclusively. There are no automatic outreach emails, file uploads, external analytics or marketing exports in this flow.

## Privacy and maintenance

- The consent wording is versioned as `network-1.1`. Version 1.0 covered the profile and contact about suitable projects. Version 1.1 explicitly includes selected project roles. Both have a 12-month retention period. Preserve the wording for each version. Record the time, language and version with the profile. A material wording change needs a matching version in the shared validator and a new SQL migration.
- Repeat submissions for the same normalised email receive the same generic response. They cannot change details, renew consent or reveal membership. The form does not verify control of an email inbox. Confirm identity before acting on changes. For an update, verify the request, remove the old profile and ask the person to register again. For withdrawal, verify the request and delete the network profile. Review any separately held records according to their purpose.
- The talent pool starts empty. No old CVs, interview notes, client details or personal contacts have been copied to it. Keep the public catalogue in `shared/networkRoles.ts`. Preserve existing IDs so saved profiles and links keep working.
- Run `npm run check` before release. The SQL integration tests use a fresh database and check permissions, input validation, duplicate handling, filtering, shortlisting, deletion and expiry. The hosted scheduler and live identity provider require separate production verification.
