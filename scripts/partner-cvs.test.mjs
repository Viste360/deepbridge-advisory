import { afterEach, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { opportunities } from "../shared/opportunities";
import callback from "../api/compliance/scan-callback.ts";
import download from "../api/admin/partner-cv.ts";
import cron, { scanPartnerCVs } from "../api/cron/partner-cvs.ts";
import { requestMalwareScan } from "../api/_lib/scanner.ts";
import { getSupabaseAdmin, requirePortalUser, PortalHttpError } from "../api/_lib/server.ts";

vi.mock("../api/_lib/server.js", async original => ({
  ...await original(),
  getSupabaseAdmin: vi.fn(),
  requirePortalUser: vi.fn(),
  enforceRateLimit: vi.fn(),
}));
vi.mock("../api/_lib/scanner.js", () => ({ requestMalwareScan: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const pdf = Buffer.from("%PDF-1.6\n%%EOF").toString("base64");

async function invoke(fn, body, method = "POST", token = "local") {
  const res = { setHeader: vi.fn(), end: vi.fn() };
  await fn({ method, headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body }, res);
  return res;
}

it.each(["en", "de", "es"])("ships six %s PDF pages with matching registration links", async locale => {
  const bytes = await readFile("public/briefs/automotive-" + locale + ".pdf");
  const document = await PDFDocument.load(bytes);
  const pages = document.getPages();
  expect(pages).toHaveLength(6);
  const root = "https://deepbridgeadvisory.com" + (locale === "en" ? "" : "/" + locale);
  opportunities.forEach(({ reference, role }, i) => {
    const links = pages[i].node.Annots().asArray().map(item => document.context.lookup(item).toString());
    expect(links).toHaveLength(2);
    expect(links[0]).toContain(root + "/contact?type=consultant&role=" + role + "&assignments=" + reference + "#contact-form");
    expect(links[1]).toContain(root + "/opportunities");
  });
});

it("requires the scheduler secret and an authenticated verdict before accessing the queue", async () => {
  vi.stubEnv("CRON_SECRET", "fixture");
  vi.stubEnv("MALWARE_SCAN_CALLBACK_SECRET", "fixture");
  expect((await invoke(cron, {}, "GET")).statusCode).toBe(401);
  expect((await invoke(callback, { objectId: id, artifactKind: "network_cv", status: "clean" })).statusCode).toBe(401);
  expect(getSupabaseAdmin).not.toHaveBeenCalled();
});

it.each(["clean", "failed", "infected"])("processes a %s CV callback by pending scan ID only", async status => {
  vi.stubEnv("MALWARE_SCAN_CALLBACK_SECRET", "local");
  const eq = vi.fn().mockReturnThis();
  const update = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ update }));
  getSupabaseAdmin.mockReturnValue({ from });
  const result = await invoke(callback, { objectId: id, objectType: "compliance_submission", artifactKind: "network_cv", status });
  expect(result.statusCode).toBe(200);
  expect(from.mock.calls).toEqual([["network_cvs"]]);
  expect(eq.mock.calls).toEqual([["scan_id", id], ["state", "pending"]]);
  const patch = update.mock.calls[0][0];
  expect(patch.scan_id).toBeNull();
  if (status === "failed") {
    expect(patch.next_at).toBeTruthy();
    expect(patch.state).toBeUndefined();
  } else {
    expect(patch.state).toBe(status);
    expect(patch.scanned_at).toBeTruthy();
    if (status === "infected") expect(patch.pdf).toBeNull();
    else expect(patch.pdf).toBeUndefined();
  }
});

it("only stages anonymous scan IDs, cleans stale copies and removes the current copy if scanning fails", async () => {
  const stale = "cccccccc-cccc-4ccc-8ccc-cccccccccccc.pdf";
  const storage = {
    list: async () => ({ data: [{ name: stale, created_at: "2020-01-01" }] }),
    upload: vi.fn().mockResolvedValue({}),
    remove: vi.fn().mockResolvedValue({}),
  };
  const rpc = vi.fn().mockResolvedValue({ data: [{ scan_id: id, pdf }] });
  const admin = { rpc, storage: { from: vi.fn(() => storage) } };
  requestMalwareScan.mockRejectedValue(new Error("offline"));
  await expect(scanPartnerCVs(admin)).rejects.toThrow("offline");
  expect(admin.storage.from).toHaveBeenCalledWith("partner-cv-scans");
  expect(rpc).toHaveBeenCalledWith("claim_network_cv");
  expect(requestMalwareScan).toHaveBeenCalledWith({
    objectType: "compliance_submission", objectId: id, bucket: "partner-cv-scans",
    artifactKind: "network_cv", storagePath: id + ".pdf",
  }, expect.any(Number));
  expect(storage.remove.mock.calls).toEqual([[[stale]], [[id + ".pdf"]]]);
});

it("restricts the private attachment to an administrator with a retrievable CV", async () => {
  const rpc = vi.fn().mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: pdf });
  getSupabaseAdmin.mockReturnValue({ rpc });
  requirePortalUser.mockRejectedValueOnce(new PortalHttpError(403, "Forbidden")).mockResolvedValue({ user: { id } });
  expect((await invoke(download, { id })).statusCode).toBe(403);
  expect(requirePortalUser).toHaveBeenCalledWith(expect.anything(), expect.anything(), "admin");
  expect(rpc).not.toHaveBeenCalled();
  expect((await invoke(download, { id })).statusCode).toBe(404);
  const response = await invoke(download, { id });
  expect(response.statusCode).toBe(200);
  expect(response.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store, private");
  expect(response.setHeader).toHaveBeenCalledWith("Content-Disposition", expect.stringContaining("attachment"));
  expect(response.end).toHaveBeenCalledWith(Buffer.from(pdf, "base64"));
});
