import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { verifyOrUpload } from "../api/_lib/driveArchive.ts";
import cron from "../api/cron/drive-archive.ts";
import { timesheetsCsv } from "../shared/timesheetCsv.ts";

const db = new PGlite();
const sql = async (q, args) => (await db.query(q, args)).rows;
const claim = async (version = null) => (await sql("select * from claim_portal_drive_job($1)", [version]))[0];
const finish = async (job, char, error = null) => (await sql(
  "select finish_portal_drive_job($1,$2,$3,$4) done", [job.id, job.lease_id, char?.repeat(64), error]
))[0].done;
const id = "77777777-7777-4777-8777-777777777777";
const migration = new URL("../supabase/migrations/20261231094600_automatic_drive_archives.sql", import.meta.url);

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table contract_versions(
      id uuid primary key, malware_scan_status text, locked_at timestamptz, content_sha256 text,
      signed_at timestamptz, final_scan_status text, certificate_scan_status text, source_storage_path text,
      pending_final_storage_path text, final_storage_path text, certificate_storage_path text,
      drive_source_file_id text, drive_final_file_id text, drive_certificate_file_id text,
      drive_sync_status text, drive_synced_at timestamptz);
    create table signature_envelopes(
      id uuid primary key, provider_status text, completed_at timestamptz,
      final_scan_status text, certificate_scan_status text, final_content_sha256 text,
      certificate_content_sha256 text, pending_final_storage_path text, pending_certificate_storage_path text);
    create table portal_profiles(id uuid, full_name text);
    create table assignments(id uuid, title text);
    create table timesheets(id uuid, consultant_id uuid, assignment_id uuid, week_start date,
      status text, review_note text, entries jsonb, reviewed_by uuid, reviewed_at timestamptz);
    create table audit_events(actor_label text, action text, object_type text, object_id text, metadata jsonb);
    ${await readFile(migration, "utf8")}
    insert into portal_drive_files(sha256,file_id,parent_id,size_bytes,mime_type)
      select repeat(c,64),c,'parent',30,case when c='d' then 'text/csv' else 'application/pdf' end
      from unnest(array['a','b','c','d']) as c;
  `);
}, 30000);
afterAll(async () => db.close());
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("requires a clean published pair, serialises workers and retries without stale receipts", async () => {
  await db.exec(`insert into contract_versions(id,source_storage_path,malware_scan_status,content_sha256)
    values ('${id}','source.pdf','pending',repeat('a',64))`);
  expect(await claim()).toBeUndefined();
  await db.exec("update contract_versions set malware_scan_status='clean',locked_at=now(),final_scan_status='clean',certificate_scan_status='pending'");
  const first = await claim();
  expect(first.artifact).toBe("source");
  expect(await claim(id)).toBeUndefined();
  expect(await finish(first, null, "verification")).toBe(false);
  expect(await claim()).toBeUndefined();
  const second = await claim(id);
  expect(second.attempts).toBe(2);
  await sql("update portal_drive_jobs set next_attempt_at=now()-interval '1 second' where id=$1", [first.id]);
  const third = await claim();
  expect(await finish(second, "a")).toBe(false);
  await expect(finish(third,"b")).rejects.toThrow("Unexpected archive content");
  expect(await finish(third,"a")).toBe(true);
  expect(await claim()).toBeUndefined();
  await db.exec("update contract_versions set certificate_scan_status='clean'");
  expect(await claim()).toBeUndefined();
  await db.exec("update contract_versions set signed_at=now(), final_storage_path='signed.pdf', certificate_storage_path='audit.pdf'; update contract_versions set signed_at=signed_at");
  const signed = await claim(id);
  expect(signed.artifact).toBe("final");
  expect(await finish(signed,"b")).toBe(true);
  expect(await sql("select drive_sync_status from contract_versions")).toEqual([{drive_sync_status:"pending"}]);
  const audit = await claim(id);
  expect(audit.artifact).toBe("certificate");
  expect(await finish(audit,"c")).toBe(true);
  expect(await finish(audit,"c")).toBe(false);
  expect(await sql("select drive_sync_status,drive_certificate_file_id from contract_versions")).toEqual([{drive_sync_status:"synced",drive_certificate_file_id:"c"}]);
  expect(await sql("select * from audit_events")).toHaveLength(3);
  expect(await claim()).toBeUndefined();
});

it("queues consultant outputs exactly once and allows existing file IDs to cover matching bytes", async () => {
  await db.exec(`insert into signature_envelopes values ('${id}','security_review',null,'clean','clean',repeat('b',64),repeat('c',64),'1.pdf','2.pdf')`);
  expect(await claim()).toBeUndefined();
  await db.exec("update signature_envelopes set provider_status='completed',completed_at=now();update signature_envelopes set provider_status='completed'");
  expect(await claim(id)).toBeUndefined();
  expect(await finish(await claim(), "b")).toBe(true);
  expect(await finish(await claim(), "c")).toBe(true);
  expect(await claim()).toBeUndefined();
  expect(await sql("select distinct sha256 from portal_drive_jobs where category='agreement'")).toHaveLength(2);
});

it("freezes approval values for the same safe CSV as the portal and removes the snapshot on success", async () => {
  await db.exec(`insert into portal_profiles values ('${id}','Test');
    insert into assignments values ('${id}','Project');
    insert into timesheets values ('${id}','${id}','${id}','2026-12-28','submitted','',
    '[{"date":"2026-12-28","hours":1,"notes":"=1+1"}]',null,null);
    update timesheets set status='returned';`);
  expect(await claim()).toBeUndefined();
  await db.exec(`update timesheets set status='approved',reviewed_at=now(),reviewed_by='${id}',review_note='A, "B"';
    update portal_profiles set full_name='Changed';update timesheets set status='approved'`);
  const job = await claim();
  const csv = timesheetsCsv([job.sheet]);
  expect(csv).toContain(`"Test","Project","2026-12-28","2026-12-28","1","'=1+1","Approved","A, ""B"""`);
  expect(await finish(job,"d")).toBe(true);
  expect(await sql("select sheet from portal_drive_jobs where category='timesheet'")).toEqual([{sheet:null}]);
  expect(await claim()).toBeUndefined();
  expect(await sql("select has_table_privilege('authenticated','portal_drive_jobs','select') as visible, has_function_privilege('anon','claim_portal_drive_job(uuid)','execute') as callable")).toEqual([{visible:false,callable:false}]);
});

const pdf = { data: Buffer.from("%PDF-test"), mimeType: "application/pdf", filename:"Test.pdf" };
const reservation = {file_id:"reserved", parent_id:"parent", size_bytes:pdf.data.length, mime_type:pdf.mimeType, verified_at:null};
const sha = "a".repeat(64);
const stored = {id:"reserved", size:String(pdf.data.length), mimeType:pdf.mimeType, sha256Checksum:sha, parents:["parent"], trashed:false};

it("reconciles an ambiguous upload conflict using the same reserved ID and reads back the bytes' checksum", async () => {
  const mock = vi.fn().mockResolvedValueOnce(new Response("", {status:404}))
    .mockResolvedValueOnce(new Response("", {status:409})).mockResolvedValueOnce(Response.json(stored))
    .mockResolvedValueOnce(Response.json(stored));
  vi.stubGlobal("fetch",mock);
  await verifyOrUpload("test", reservation, pdf, sha);
  expect(mock.mock.calls[1][1].body.toString()).toContain('"id":"reserved"');
  expect(await verifyOrUpload("test", reservation, pdf, sha)).toBe(false);
  expect(mock.mock.calls.filter(([,init]) => init.method === "POST")).toHaveLength(1);
});

it.each([{trashed:true},{size:1},{parents:["other"]},{sha256Checksum:"wrong"},{id:"other"},{mimeType:"other"},null])(
  "does not replace or accept a previously verified file if Drive returns %j", async mismatch => {
    const mock = vi.fn().mockResolvedValue(mismatch ? Response.json({...stored,...mismatch}) : new Response("",{status:404}));
    vi.stubGlobal("fetch",mock);
    await expect(verifyOrUpload("test",{...reservation,verified_at:"2026-12-31"},pdf,sha)).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(1);
  }
);

it("does not allow public or misconfigured cron calls", async () => {
  const response = {setHeader:vi.fn(),end:vi.fn()};
  for (const secret of [undefined,"test"]) {
    vi.stubEnv("CRON_SECRET",secret);
    await cron({method:"GET",headers:{authorization: secret ? "Bearer fake" : "Bearer undefined"}},response);
    expect(response.statusCode).toBe(401);
  }
});
