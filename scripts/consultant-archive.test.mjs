import { createHash } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { syncComplianceArchive, uploadApprovedFile } from "../api/_lib/complianceArchive";

const bytes = Buffer.from("%PDF-1.6 test");
const file = { id:"submission", requirement_id:"requirement", consultant_id:"user",
  original_filename:"check.pdf", size_bytes:bytes.length, mime_type:"application/pdf" };
const checksum = createHash("sha256").update(bytes).digest("hex");
const response = { id:"reserved", parents:["person"], size:String(bytes.length), mimeType:"application/pdf",
  appProperties:{submissionId:file.id}, sha256Checksum:checksum, trashed:false };

afterEach(() => vi.unstubAllGlobals());

function mockDrive(overrides = {}, status = 200) {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({files:[{id:"compliance"}]}))
    .mockResolvedValueOnce(Response.json({files:[{id:"person"}]}))
    .mockResolvedValueOnce(Response.json({id:"reserved"},{status}))
    .mockResolvedValueOnce(Response.json({...response,...overrides}));
  vi.stubGlobal("fetch", request);
  return request;
}

it.each([200,409])("verifies the reserved file even on a duplicate upload response (%i)", async status => {
  const request = mockDrive({}, status);
  expect(await uploadApprovedFile("test","root",file,"reserved",bytes)).toBe(checksum);
  expect(decodeURIComponent(request.mock.calls[0][0])).toContain("Consultant compliance");
  expect(decodeURIComponent(request.mock.calls[1][0])).toContain("'compliance' in parents");
  expect(request.mock.calls[2][1].body.toString()).toContain('"id":"reserved"');
  expect(request.mock.calls[3][0]).toContain("files/reserved?");
});

it.each([{sha256Checksum:"bad"},{parents:["other"]},{trashed:true},{size:0},
  {appProperties:{submissionId:"other"}},{mimeType:"text/plain"}])("rejects mismatched Drive metadata %j", async override => {
  mockDrive(override);
  await expect(uploadApprovedFile("test","root",file,"reserved",bytes)).rejects.toThrow("verification failed");
});

it("does not copy a missing, already synced or in-progress archive", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  for (const status of [null,"synced","syncing"]) {
    const chain = {select:()=>chain, update:()=>chain, eq:()=>chain, or:()=>chain,
      maybeSingle:vi.fn().mockResolvedValueOnce({data:null}).mockResolvedValueOnce({data:status ? {status} : null})};
    expect(await syncComplianceArchive("test",{from:()=>chain})).toBe(status || "failed");
  }
  expect(request).not.toHaveBeenCalled();
});
