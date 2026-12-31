import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
const sql = async (statement, args) => (await db.query(statement, args)).rows;
const migration = name => readFile(new URL("../supabase/migrations/" + name + ".sql", import.meta.url), "utf8");
const id = "77777777-7777-4777-8777-777777777777";
const reviewer = "88888888-8888-4888-8888-888888888888";
const slugs = ["business-registration", "vat-confirmation", "tax-information", "professional-indemnity",
  "public-liability", "identity", "bank-confirmation", "a1-certificate", "cv", "certifications"];

beforeAll(async () => {
  const base = await migration("202607260001_consultant_portal");
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.role() returns text language sql as $$select 'service_role'$$;
    create function auth.uid() returns uuid language sql as $$select '${reviewer}'::uuid$$;
    create function public.is_portal_admin() returns boolean language sql as $$select true$$;
    ${base.slice(base.indexOf("create type public.portal_role"),base.indexOf("create index audit_events_consultant_created_idx"))}
    ${base.slice(base.indexOf("create or replace function public.review_compliance_submission"),base.indexOf("revoke all on function public.review_compliance_submission"))}
    ${await migration("20261230231800_consultant_onboarding")}
    create trigger new_user after insert or update of email_confirmed_at on auth.users
      for each row execute function public.handle_portal_user_created();
    insert into auth.users values ('${reviewer}','admin@example.invalid',now());
    insert into portal_profiles (id,email,full_name,role,access_status)
      values ('${reviewer}','admin@example.invalid','Reviewer','admin','active');
    insert into compliance_requirements(slug,title,description)
      select slug,slug,slug from unnest(array['${slugs.join("','")}']) slug;
  `);
}, 30000);
afterAll(async () => db.close());

it("separates invitation, approval and explicit assignment while preserving the original checklist", async () => {
  await db.exec(`
    insert into portal_invitations(email,full_name) values ('test@example.invalid','Test');
    insert into auth.users values ('${id}','test@example.invalid',null);
    select public.bootstrap_invited_consultant('${id}','Test','Test');
    select public.bootstrap_invited_consultant('${id}','Test','Test');
  `);
  expect(await sql("select access_status,accepted_at from portal_profiles join portal_invitations using(email)"))
    .toEqual([{access_status:"invited",accepted_at:null}]);
  await sql("update auth.users set email_confirmed_at=now() where id=$1",[id]);
  expect(await sql("select access_status,accepted_at from portal_profiles join portal_invitations using(email)"))
    .toEqual([{access_status:"active",accepted_at:null}]);
  expect(await sql("select * from assignment_consultants")).toEqual([]);
  expect(await sql("select * from assigned_documents")).toEqual([]);
  expect(await sql("select * from onboarding_tasks where assignment_id is null")).toHaveLength(14);
  expect(await sql("select * from portal_compliance_summary where status='missing'")).toHaveLength(10);

  const upload = async slug => (await sql(`insert into compliance_submissions
    (requirement_id,consultant_id,storage_path,original_filename,mime_type,size_bytes)
    select c.id,c.consultant_id,gen_random_uuid()::text,'test.pdf','application/pdf',10
      from consultant_compliance_requirements c join compliance_requirements r on r.id=c.requirement_id
      where r.slug=$1 returning id`,[slug]))[0].id;
  const review = (file, status = "accepted") => sql("select review_compliance_submission($1,$2,'test')",[file,status]);
  const done = async () => (await sql("select task_key from onboarding_tasks where complete order by task_key")).map(t => t.task_key);
  const completed = ["profile"];
  const expected = ["registration", null, "tax", null, "insurance", "identity", "bank"];
  for (const [index, slug] of slugs.entries()) {
    const file = await upload(slug);
    await expect(review(file)).rejects.toThrow("Security scan");
    await sql("update compliance_submissions set malware_scan_status='clean',status='under_review' where id=$1",[file]);
    await review(file, "rejected");
    expect(await done()).toEqual(completed);
    expect(await sql("select * from compliance_drive_archives where submission_id=$1",[file])).toEqual([]);
    await review(file);
    if (expected[index]) completed.push(expected[index]);
    expect(await done()).toEqual(completed.sort());
  }
  expect(await sql("select * from portal_compliance_summary where drive_sync_status='pending'")).toHaveLength(10);
  const old = (await sql("select submission_id from portal_compliance_summary where title='public-liability'"))[0];
  await upload("public-liability");
  expect(await done()).not.toContain("insurance");
  await expect(review(old.submission_id)).rejects.toThrow("newer submission");

  await db.exec(`
    insert into organisations(legal_name,country_code,organisation_type) values ('Fictional','GB','test');
    insert into assignments(contracting_organisation_id,title,programme,primary_location,start_date,
      expected_end_display,onsite_expectation,currency,daily_rate,trial_period,notice_terms,accommodation_terms,
      travel_terms,contact_name,contact_role,contact_email)
      select id,'QA','QA','QA',current_date,'','','GBP',0,'','','','','','','' from organisations;
    insert into assignment_consultants(assignment_id,consultant_id) select a.id,c.id from assignments a,consultants c;
  `);
  expect(await sql("select * from consultant_compliance_requirements where assignment_id is not null")).toHaveLength(10);
  expect(await sql("select * from onboarding_tasks where assignment_id is not null and complete")).toHaveLength(5);
  expect(await sql("select * from assigned_documents")).toHaveLength(0);
}, 20000);
