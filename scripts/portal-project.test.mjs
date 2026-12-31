import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, it, vi } from "vitest";
import { matchesDocumentTarget, requireDocumentProject } from "../api/_lib/documentTarget.ts";
import uploadUrl from "../api/admin/documents/upload-url.ts";
import finalize from "../api/admin/documents/upload-finalize.ts";
import callback from "../api/compliance/scan-callback.ts";
import { getSupabaseAdmin } from "../api/_lib/server.ts";

vi.mock("../api/_lib/server.js", async (original) => ({
  ...await original(),
  getSupabaseAdmin: vi.fn(),
  requirePortalUser: async () => ({ user: { id: "test" } }),
  enforceRateLimit: vi.fn(),
  readJsonBody: async (req) => req.body,
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

const doc = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const project = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const other = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const file = "dddddddd-dddd-4ddd-8ddd-dddddddddddd.pdf";
const pdf = { documentId: doc, mimeType: "application/pdf", sizeBytes: 123 };
const post = async (handler, body) => {
  const res = { setHeader: vi.fn(), end: (data) => { res.body = JSON.parse(data); } };
  await handler({ method: "POST", headers: { authorization: "Bearer mock" }, body }, res);
  return { status: res.statusCode, body: res.body };
};

function withProject() {
  const upload = vi.fn(async (path) => ({ data: { path, token: "mock" } }));
  const db = {
    from(table) {
      const match = {};
      return {
        select() { return this; },
        eq(key, value) { match[key] = value; return this; },
        single: async () => ({ data: table === "documents" ? { id: doc } : null }),
        maybeSingle: async () => ({
          data: table === "assignments" && match.id === project && match.status === "active"
            ? { id: project } : null,
        }),
      };
    },
    storage: { from: () => ({ createSignedUploadUrl: upload }) },
  };
  getSupabaseAdmin.mockReturnValue(db);
  return { db, upload };
}

it("does not issue upload URLs to stale clients or inactive projects", async () => {
  const { db, upload } = withProject();
  expect((await post(uploadUrl, pdf)).status).toBe(400);
  expect((await post(uploadUrl, { ...pdf, assignmentId: other })).status).toBe(409);
  await expect(requireDocumentProject(db, project + "extra")).rejects.toMatchObject({ status: 400 });
  expect(upload).not.toHaveBeenCalled();
});

it("binds the private upload to one selected project and document", async () => {
  const { upload } = withProject();
  const result = await post(uploadUrl, { ...pdf, assignmentId: project });
  expect(result.status).toBe(200);
  expect(upload).toHaveBeenCalledOnce();
  const path = result.body.path;
  expect(matchesDocumentTarget(path, doc, project)).toBe(true);
  expect(matchesDocumentTarget(path, other, project)).toBe(false);
  expect(matchesDocumentTarget(path, doc, other)).toBe(false);
  expect(matchesDocumentTarget(`source/${doc}/${project}/sub/${file}`, doc, project)).toBe(false);
});

it("rejects a project switch or unscoped legacy path before touching storage", async () => {
  withProject();
  for (const storagePath of [`source/${doc}/${other}/${file}`, `source/${doc}/${file}`]) {
    const res = await post(finalize, { ...pdf, assignmentId: project, storagePath,
      versionLabel: "1.0", originalFilename: "file.pdf", contentSha256: "a".repeat(64) });
    expect(res.status).toBe(409);
    expect(res.body.error).toContain("selected project");
  }
});

it("does not distribute a clean document after its project was archived", async () => {
  vi.stubEnv("MALWARE_SCAN_CALLBACK_SECRET", "mock");
  const insert = vi.fn();
  const from = vi.fn((table) => table === "audit_events" ? { insert } : {
    update() { return this; }, eq() { return this; }, select() { return this; },
    single: async () => ({ data: { id: doc, assignment_id: project, assignments: { status: "archived" } } }),
  });
  getSupabaseAdmin.mockReturnValue({ from });
  const result = await post(callback, { objectId: doc, objectType: "document_version", status: "clean" });
  expect(result.status).toBe(200);
  expect(from).not.toHaveBeenCalledWith("assigned_documents");
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({ action: "document_publication_skipped" }));
});

it("retains significant zeros and cents without changing stored fees or view access", async () => {
  const db = new PGlite();
  try {
    const migration = new URL("../supabase/migrations/20261231175400_correct_assignment_daily_fee_display.sql", import.meta.url);
    await db.exec(`
      create table organisations(id int, legal_name text);
      create table assignments(
        id int, title text, programme text, primary_location text, start_date date,
        expected_end_display text, onsite_expectation text, currency char(3), daily_rate numeric(12,2),
        trial_period text, notice_terms text, accommodation_terms text, travel_terms text,
        contact_name text, contact_role text, contact_email text, customer_organisation_id int, end_customer_organisation_id int);
      insert into assignments(id,currency,daily_rate) values
        (1,'EUR',0),(2,'EUR',500),(3,'GBP',750),(4,'EUR',50.50),(5,'USD',17.25),(6,'EUR',0.05);
      ${await readFile(migration,"utf8")}
    `);
    const rows = (await db.query("select daily_rate_display from portal_assignment_summary order by id")).rows;
    expect(rows.map(r => r.daily_rate_display)).toEqual([
      "€0 per day", "€500 per day", "GBP 750 per day", "€50.50 per day", "USD 17.25 per day", "€0.05 per day",
    ]);
    const result = await db.query("select reloptions from pg_class where oid='portal_assignment_summary'::regclass");
    expect(result.rows[0].reloptions).toContain("security_invoker=true");
  } finally { await db.close(); }
}, 30000);
