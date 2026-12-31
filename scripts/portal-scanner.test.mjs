import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { scanQueuedEvidence } from "../api/_lib/scanner.ts";
import cron from "../api/cron/evidence-scans.ts";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn() }));
const db = new PGlite();
const sql = async (q, args) => (await db.query(q, args)).rows;
const claim = async (pick=true) => (await sql("select * from claim_portal_scan($1)",[pick]))[0];
const release = async owner => (await sql("select release_portal_scan($1) as result",[owner]))[0].result;
const person = "77777777-7777-4777-8777-777777777777";
const req = "88888888-8888-4888-8888-888888888888";
const prefix = person+"/"+req+"/";
const migration = new URL("../supabase/migrations/20261231105900_serialize_portal_scans.sql", import.meta.url);

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create table consultant_compliance_requirements(id uuid primary key, consultant_id uuid);
    create table compliance_submissions(
      id uuid primary key default gen_random_uuid(), consultant_id uuid default '${person}',
      requirement_id uuid default '${req}', status text default 'uploaded', malware_scan_status text default 'pending',
      storage_path text, superseded_at timestamptz, uploaded_at timestamptz default now());
    grant all on compliance_submissions,consultant_compliance_requirements to service_role;
    insert into consultant_compliance_requirements values ('${req}','${person}');
    insert into compliance_submissions(storage_path) values ('${prefix}'||gen_random_uuid()||'.pdf');
    insert into compliance_submissions(storage_path) values ('other/'||gen_random_uuid()||'.pdf');
    insert into compliance_submissions(storage_path,status,malware_scan_status)
      values ('${prefix}'||gen_random_uuid()||'.pdf','rejected','infected');
    ${await readFile(migration,"utf8")}
    set role service_role;
  `);
}, 30000);
afterAll(async () => db.close());
afterEach(() => {vi.unstubAllEnvs();vi.unstubAllGlobals();});

it("recovers pending evidence, excludes invalid paths, and serialises uploads with interactive signing", async () => {
  expect(await sql("select * from portal_evidence_scans")).toHaveLength(1);
  const old = await claim();
  expect(old.storage_path.startsWith(prefix)).toBe(true);
  await db.exec(`insert into compliance_submissions(storage_path)
    select '${prefix}'||gen_random_uuid()||'.pdf' from generate_series(1,6)`);
  expect(await sql("select * from portal_evidence_scans")).toHaveLength(7);
  expect(await claim(false)).toBeUndefined();
  expect(await claim()).toBeUndefined();
  expect(await release(old.lease_id)).toBe("retry");
  const next=await claim();
  expect(next.submission_id).not.toBe(old.submission_id);
  await sql("update compliance_submissions set malware_scan_status='clean',status='under_review' where id=$1",[next.submission_id]);
  expect(await release(next.lease_id)).toBe("finished");
  const interactive=await claim(false);
  expect(interactive.submission_id).toBeNull();
  expect(await claim()).toBeUndefined();
  await sql("update portal_scan_lease set expires_at=now()-interval '1 second'");
  const newLease=await claim();
  expect(await release(interactive.lease_id)).toBe("stale");
  expect(await claim(false)).toBeUndefined();
  await sql("update compliance_submissions set superseded_at=now() where id=$1",[newLease.submission_id]);
  expect(await release(newLease.lease_id)).toBe("finished");
  await sql("update compliance_submissions set malware_scan_status='infected',status='rejected' where id<>$1 and malware_scan_status='pending'",[old.submission_id]);
  expect(await claim()).toBeUndefined();
  await sql("update portal_evidence_scans set due_at=now()-interval '1 second'");
  expect((await claim()).submission_id).toBe(old.submission_id);
  expect(await sql("select has_table_privilege('authenticated','portal_evidence_scans','select') visible,has_function_privilege('anon','claim_portal_scan(boolean)','execute') callable")).toEqual([{visible:false,callable:false}]);
});

function setupScanner(){
  for (const key of ["MALWARE_SCAN_TRIGGER_SECRET","MALWARE_SCAN_CALLBACK_SECRET","MALWARE_SCAN_PROVIDER"]) vi.stubEnv(key,"test");
  vi.stubEnv("MALWARE_SCAN_SERVICE_URL","https://scanner.example.invalid");
}
it("does not interpret HTTP success as a clean scan when a callback is missing", async () => {
  setupScanner();
  const fetcher=vi.fn().mockResolvedValue(new Response("{}",{status:200}));
  vi.stubGlobal("fetch",fetcher);
  const rpc=vi.fn().mockResolvedValueOnce({data:[{lease_id:"mine",submission_id:"id",storage_path:"path"}]})
    .mockResolvedValueOnce({data:"retry"}).mockResolvedValueOnce({data:[]});
  expect(await scanQueuedEvidence({rpc})).toEqual({finished:0,retried:1});
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({objectType:"compliance_submission",objectId:"id",bucket:"consultant-compliance",storagePath:"path"});
  expect(rpc.mock.calls[1]).toEqual(["release_portal_scan",{lease:"mine"}]);
});

it("leaves an interrupted scan leased until expiry",async()=>{
  setupScanner();
  vi.stubGlobal("fetch",vi.fn().mockRejectedValue(new Error("network")));
  const rpc=vi.fn().mockResolvedValueOnce({data:[{lease_id:"mine",submission_id:"id",storage_path:"path"}]});
  await expect(scanQueuedEvidence({rpc})).rejects.toMatchObject({status:502});
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("rejects unauthenticated cron and non-GET traffic",async()=>{
  vi.stubEnv("CRON_SECRET","fixture");
  const response={setHeader:vi.fn(),end:vi.fn()};
  await cron({method:"GET",headers:{}},response);
  expect(response.statusCode).toBe(401);
  await cron({method:"POST",headers:{authorization:"Bearer fixture"}},response);
  expect(response.statusCode).toBe(405);
});
