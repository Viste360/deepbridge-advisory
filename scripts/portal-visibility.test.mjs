import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createPreviewDatabase } from "./network-preview.mjs";

// A disposable PostgreSQL instance. Project the columns used by the real
// computed fields so these checks run without credentials or hosted data.
let db;
const rowId = n => `'00000000-0000-4000-8000-${String(n).padStart(12, "0")}'`;
const [person, rehearsal, project, fakeProject, org, fakeOrg, template, version, fakeVersion] =
  [1, 2, 3, 4, 5, 6, 7, 8, 9].map(rowId);
const rows = async text => (await db.query(text)).rows;
const flags = async table => (await rows(`select portal_is_test(r) as hidden from ${table} r order by id`)).map(r => r.hidden);

beforeAll(async () => {
  ({ db } = await createPreviewDatabase());
  const migration = await readFile(new URL("../supabase/migrations/20270101073443_portal_operational_filters.sql", import.meta.url), "utf8");
  await db.exec(`
    reset role;
    create table organisations(id uuid, legal_name text, trading_name text);
    create table organisation_contacts(id int,full_name text,email text);
    create table consultants(id uuid,user_id uuid,organisation_id uuid,legal_name text,business_name text);
    create table portal_profiles(id uuid,full_name text,business_name text,email text);
    create table assignments(id uuid,title text,programme text,contracting_organisation_id uuid,
      customer_organisation_id uuid,end_customer_organisation_id uuid);
    create table assignment_consultants(id int,consultant_id uuid,assignment_id uuid);
    create table documents(id uuid,title text,slug text);
    create table document_versions(id uuid,document_id uuid,assignment_id uuid,version_label text,original_filename text);
    create table assigned_documents(id int,consultant_id uuid,assignment_id uuid,document_version_id uuid);
    create table onboarding_tasks(id int,consultant_id uuid,assignment_id uuid,title text);
    create table contract_versions(id int,contract_id int,original_filename text,version_label text);
    create table contract_parties(contract_id int,signatory_name text,signatory_email text);
    create table contracts(id int,reference text,title text,assignment_id uuid,owner_organisation_id uuid,counterparty_organisation_id uuid);
    create table timesheets(id int,consultant_id uuid,assignment_id uuid,entries jsonb,review_note text);
    create table supplier_service_records(id int,consultant_id uuid,assignment_id uuid,original_filename text,summary text,invoice_reference text);
    create table consultant_compliance_requirements(id int,assignment_id uuid);
    create view portal_assignment_summary as select id from assignments;
    create view portal_document_summary as select id from assigned_documents;
    create view portal_onboarding_summary as select id from onboarding_tasks;
    create table portal_compliance_summary(id int, consultant_id uuid,original_filename text);
    ${migration}
    insert into organisations values (${org},'Test Engineering GmbH',null),(${fakeOrg},'[TEST] Components',null);
    insert into portal_profiles values
      (${person},'QA Director',null,'qa@talent.example'),
      (${rehearsal},'New person',null,'somebody+db-qa-51@talent.example');
    insert into consultants values (${rowId(10)},${person},null,null,null),(${rowId(11)},${rehearsal},null,null,null);
    insert into assignments values
      (${project},'SAP QA and test management','Testing',${org},null,null),
      (${fakeProject},'Normal title','db-qa-2027-001',${org},null,null),
      (${rowId(12)},'Linked','One',${org},null,${fakeOrg});
    insert into assignment_consultants values (1,${rowId(10)},${project}),(2,${rowId(11)},${project}),(3,${rowId(10)},${fakeProject});
    insert into documents values (${template},'Test protocol','test-protocol');
    insert into document_versions values
      (${version},${template},${project},'1','Test plan.pdf'),(${fakeVersion},${template},${fakeProject},'2','doc.pdf');
    insert into assigned_documents values (1,${person},${project},${version}),(2,${person},null,${fakeVersion}),(3,${rehearsal},null,${version});
    insert into onboarding_tasks values (1,${person},null,'Review'),(2,${rehearsal},null,'Review'),(3,${person},${fakeProject},'Setup');
    insert into consultant_compliance_requirements values (1,null),(2,${fakeProject}),(3,null),(4,${project});
    insert into portal_compliance_summary values (1,${person},null),(2,${person},null),(3,${rehearsal},null),(4,${person},'DB-QA-one.pdf');
    insert into contracts values (1,'Real','Testing',null,${org},null),(2,'DB-QA-2027','Plain',null,null,null),
      (3,'Ref','Other',null,null,${fakeOrg}),(4,'Ref','Other',null,null,null),(5,'Ref','Other',null,null,null);
    insert into contract_versions values (1,1,'ordinary.pdf','v1'),(2,1,'db-qa-draft.pdf','v2'),(3,4,'TEST ONLY - copy.pdf','v1');
    insert into contract_parties values (5,'Signer','signer@example.invalid');
    insert into timesheets values
      (1,${person},${project},'[{"notes":"Test manager on QA project"}]',null),
      (2,${person},${fakeProject},'[]',null),(3,${rehearsal},${project},'[]',null),
      (4,${person},${project},'[{"notes":""},{"notes":" [TEST] run 12"}]',null),
      (5,${person},${project},'[]','DB-QA-123 - approved');
    insert into supplier_service_records values
      (1,${person},${project},'Test plan.pdf','UAT testing','QA-100'),
      (2,${person},${project},'DB-QA-new.pdf',null,null),(3,${rehearsal},${project},'file.pdf',null,null),
      (4,${person},${fakeProject},'file.pdf',null,null);
    grant select on all tables in schema public to service_role;
    set role service_role;
  `);
}, 30000);

afterAll(async () => db?.close());

it("recognises the historic naming scheme and explicit markers without guessing from professions", async () => {
  const values = await rows(`select portal_visibility.tagged(t) as hidden from unnest(array[
    'QA 33A431 Alpha', 'QA Mobile Talent M443E73', 'QA Portal 29D0D857', 'DB-QA-next',
    'QA Engineer', 'Test Manager', 'Genuine test automation', 'Testmanagement', 'Control de calidad'
  ]) t`);
  expect(values.map(row => row.hidden)).toEqual([true,true,true,true,false,false,false,false,false]);
});

it("filters both sides of memberships without hiding real colleagues or shared projects", async () => {
  expect(await flags("portal_profiles")).toEqual([false,true]);
  expect(await flags("portal_assignment_summary")).toEqual([false,true,true]);
  expect(await flags("assignment_consultants")).toEqual([false,true,true]);
  expect(await flags("portal_onboarding_summary")).toEqual([false,true,true]);
  expect(await flags("portal_compliance_summary")).toEqual([false,true,true,true]);
});

it("keeps QA versions out of signing without hiding a genuine master document or contract", async () => {
  expect(await flags("portal_document_summary")).toEqual([false,true,true]);
  expect(await flags("documents")).toEqual([false]);
  expect(await flags("contracts")).toEqual([false,true,true,true,true]);
  expect(await flags("contract_versions")).toEqual([false,true,true]);
});

it("filters existing and future weeks and supplier uploads before CSV or review", async () => {
  expect(await flags("timesheets")).toEqual([false,true,true,true,true]);
  expect(await flags("supplier_service_records")).toEqual([false,true,true,true]);
  await db.exec(`reset role; insert into timesheets values (6,${person},${project},'[]',null);
    update assignments set title='[TEST] Later' where id=${project}; set role service_role;`);
  expect(await flags("timesheets")).toEqual([true,true,true,true,true,true]);
  await db.exec(`reset role; update assignments set title='QA and testing' where id=${project}; set role service_role;`);
  expect(await flags("timesheets")).toEqual([false,true,true,true,true,false]);
});

it("does not grant anonymous execution, elevate callers, or add filters to audit and archive tables", async () => {
  const [rights] = await rows(`select count(*)::int as fields, bool_or(p.prosecdef) as elevated,
    bool_or(has_function_privilege('anon',p.oid,'execute')) as anonymous,
    bool_or(pg_get_function_identity_arguments(p.oid) ~ '(drive|audit)') as history
    from pg_proc p where p.proname='portal_is_test'`);
  expect(rights).toEqual({ fields: 17, elevated: false, anonymous: false, history: false });
});
