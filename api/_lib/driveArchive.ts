import { createHash } from "node:crypto";
import { timesheetsCsv, type CsvTimesheet } from "../../shared/timesheetCsv.js";
import { getSupabaseAdmin } from "./server.js";
import { ensureGoogleDriveFolderPath, getAccessToken, uploadDriveFile } from "./googleDrive.js";
import { serviceRecordBucket, serviceRecordMaxBytes } from "./service-records.js";

type Admin = ReturnType<typeof getSupabaseAdmin>;
type Job = {
  id: string;
  lease_id: string;
  category: "contract" | "agreement" | "timesheet" | "supplier";
  record_id: string;
  artifact: "source" | "final" | "certificate" | "csv";
  storage_path: string;
  expected_sha256: string | null;
  sheet: CsvTimesheet | null;
};
type Payload = {
  data: Buffer;
  filename: string;
  mimeType: string;
  root: string;
  folders: string[];
};
type Reservation = {
  file_id: string;
  parent_id: string;
  size_bytes: number;
  mime_type: string;
  verified_at: string | null;
};
const safeName = (s: string) => s.replace(/[\\/:*?"<>|\p{Cc}]/gu, "-").trim().slice(0, 100);
const one = <T>(x: T | T[] | null) => Array.isArray(x) ? x[0] : x;
const folderId = (name: string) => {
  const id = process.env[name]?.trim();
  if (!id || !/^[\w-]+$/.test(id)) throw new Error("Missing archive folder");
  return id;
};

async function download(admin: Admin, bucket: string, path: string) {
  if (!path || path.includes("..") || !/\.pdf$/i.test(path)) throw new Error("Invalid PDF path");
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (error || !data || data.size > 25 * 1024 * 1024) throw new Error("Cannot read PDF");
  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("Invalid PDF");
  return bytes;
}

// Recheck publication at the point of use. No caller supplies a bucket, path,
// filename or list of recipient folders through the public HTTP endpoint.
async function loadPayload(admin: Admin, job: Job): Promise<Payload> {
  const id = job.record_id;
  if (job.category === "supplier") {
    const { data: row, error } = await admin.from("supplier_service_records")
      .select("consultant_id,period_start,period_end,storage_path,original_filename,mime_type,size_bytes,content_sha256")
      .eq("id", id).eq("status", "submitted").eq("scan_status", "clean")
      .not("submitted_at", "is", null).not("scanned_at", "is", null).single();
    if (error || !row || job.artifact !== "source" || !job.expected_sha256 ||
        row.content_sha256 !== job.expected_sha256 || row.mime_type !== "application/pdf" ||
        row.size_bytes < 1 || row.size_bytes > serviceRecordMaxBytes ||
        row.storage_path !== job.storage_path || row.storage_path !== `${row.consultant_id}/${id}.pdf`)
      throw new Error("Supplier PDF not cleared");
    const data = await download(admin, serviceRecordBucket, row.storage_path);
    if (data.length !== row.size_bytes) throw new Error("Supplier PDF length changed");
    const title = safeName(row.original_filename.replace(/\.pdf$/i, "")) || "Service record";
    return {
      data, mimeType: "application/pdf", root: folderId("GOOGLE_DRIVE_TIMESHEETS_FOLDER_ID"),
      folders: ["Supplier submissions", row.period_start.slice(0, 4), row.consultant_id],
      filename: `${row.period_start} to ${row.period_end} - ${title} - ${id.slice(0, 8)}.pdf`,
    };
  }
  if (job.category === "timesheet") {
    const s = job.sheet;
    if (!s || s.status !== "approved" || s.entries.length !== 7 || job.artifact !== "csv")
      throw new Error("No approved week");
    return {
      data: Buffer.from(timesheetsCsv([s]), "utf8"),
      filename: `${s.weekStart} - ${safeName(s.consultantName)} - ${id.slice(0, 8)} - Approved.csv`,
      mimeType: "text/csv",
      root: folderId("GOOGLE_DRIVE_TIMESHEETS_FOLDER_ID"),
      folders: [s.weekStart.slice(0, 4), safeName(s.assignmentTitle) || "Project"],
    };
  }
  const root = folderId("GOOGLE_DRIVE_CONTRACTS_FOLDER_ID");
  const mimeType = "application/pdf";
  const label = job.artifact === "certificate" ? "Audit certificate" : "Signed";
  if (job.category === "agreement") {
    const { data: row, error } = await admin.from("signature_envelopes")
      .select("provider_status,completed_at,pending_final_storage_path,pending_certificate_storage_path,assigned_documents!inner(consultant_id,status,final_storage_path,certificate_storage_path,document_versions!inner(documents!inner(title)))")
      .eq("id", id).in("provider_status", ["completed", "superseded"])
      .eq("final_scan_status", "clean").eq("certificate_scan_status", "clean")
      .not("completed_at", "is", null).single();
    const assigned = one(row?.assigned_documents);
    const title = one(one(assigned?.document_versions)?.documents)?.title;
    if (error || !row || !assigned || !title || !job.expected_sha256 ||
        !row.pending_final_storage_path || !row.pending_certificate_storage_path ||
        (job.artifact === "final" ? row.pending_final_storage_path : row.pending_certificate_storage_path) !== job.storage_path)
      throw new Error("Agreement not ready");
    if (row.provider_status === "completed" &&
        (!["completed", "superseded"].includes(assigned.status) ||
         assigned.final_storage_path !== row.pending_final_storage_path ||
         assigned.certificate_storage_path !== row.pending_certificate_storage_path))
      throw new Error("Agreement not published");
    return {
      data: await download(admin, "signed-documents", job.storage_path), root, mimeType,
      folders: ["Consultant agreements", assigned.consultant_id],
      filename: `${safeName(title)} - ${row.completed_at.slice(0, 10)} - ${id.slice(0, 8)} - ${label}.pdf`,
    };
  }
  const { data: version, error } = await admin.from("contract_versions")
    .select("version_label,source_storage_path,final_storage_path,certificate_storage_path,final_scan_status,certificate_scan_status,signed_at,contracts!inner(reference,title,assignment:assignments(programme,title),counterparty:organisations!contracts_counterparty_organisation_id_fkey(legal_name,trading_name))")
    .eq("id", id).eq("malware_scan_status", "clean").not("locked_at", "is", null).single();
  const contract = one(version?.contracts);
  if (error || !version || !contract) throw new Error("Contract not cleared");
  const source = job.artifact === "source";
  if (!source && (!version.signed_at || !version.final_storage_path || !version.certificate_storage_path ||
      version.final_scan_status !== "clean" || version.certificate_scan_status !== "clean"))
    throw new Error("Contract not signed");
  const path = source ? version.source_storage_path : job.artifact === "final" ? version.final_storage_path : version.certificate_storage_path;
  if (path !== job.storage_path) throw new Error("Contract changed");
  const assignment = one(contract.assignment);
  const party = one(contract.counterparty);
  const ref = contract.reference || "CONTRACT";
  return {
    data: await download(admin, "contract-documents", path), root, mimeType,
    folders: [
      assignment ? `${assignment.programme || "Project"} - ${assignment.title || "Contracts"}` : "Contract Library",
      party?.trading_name || party?.legal_name || "Unfiled Counterparty",
      `${ref} - ${contract.title || "Contract"}`,
    ],
    filename: `${safeName(ref)}-v${safeName(version.version_label)}${source ? "" : " - " + label}.pdf`,
  };
}

async function driveRead(token: string, path: string, allowMissing = false) {
  const result = await fetch("https://www.googleapis.com/drive/v3/files/" + path, {
    headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000),
  });
  if (allowMissing && result.status === 404) return null;
  if (!result.ok) throw new Error("Drive lookup failed");
  return result.json();
}

const columns = "file_id,parent_id,size_bytes,mime_type,verified_at";
async function reserve(admin: Admin, token: string, sha256: string, payload: Payload): Promise<Reservation> {
  const files = () => admin.from("portal_drive_files");
  const prior = await files().select(columns).eq("sha256", sha256).maybeSingle();
  if (prior.error) throw prior.error;
  if (prior.data) return prior.data;
  const parent = await ensureGoogleDriveFolderPath(token, payload.root, payload.folders);
  const ids = await driveRead(token, "generateIds?count=1&space=drive");
  const id = ids.ids?.[0];
  if (typeof id !== "string" || !/^[\w-]+$/.test(id)) throw new Error("No Drive ID");
  // The unique digest and the provider ID are committed before sending a byte.
  // Ignore losing reservations, then read the winner, including after a timeout.
  const insert = await files().upsert({
    sha256, file_id: id, parent_id: parent, size_bytes: payload.data.length, mime_type: payload.mimeType,
  }, { onConflict: "sha256", ignoreDuplicates: true });
  if (insert.error) throw insert.error;
  const saved = await files().select(columns).eq("sha256", sha256).single();
  if (saved.error || !saved.data) throw new Error("No reservation");
  return saved.data;
}

export async function verifyOrUpload(token: string, file: Reservation, payload: Payload, sha: string) {
  if (Number(file.size_bytes) !== payload.data.length || file.mime_type !== payload.mimeType)
    throw new Error("Unexpected archive metadata");
  const lookup = (allowMissing: boolean) => driveRead(token, encodeURIComponent(file.file_id) +
    "?supportsAllDrives=true&fields=id,parents,trashed,size,mimeType,sha256Checksum", allowMissing);
  let result = await lookup(!file.verified_at);
  const uploaded = !result;
  if (!result) {
    await uploadDriveFile(token, file.parent_id, {
      id: file.file_id, filename: payload.filename, data: payload.data, mimeType: payload.mimeType,
      description: "DeepBridge verified portal archive", appProperties: { sha256: sha },
    });
    result = await lookup(false);
  }
  if (!result || result.id !== file.file_id || result.trashed || result.sha256Checksum !== sha ||
      Number(result.size) !== payload.data.length || !result.parents?.includes(file.parent_id) ||
      result.mimeType !== payload.mimeType) throw new Error("Archive verification failed");
  return uploaded;
}

export async function runDriveArchive(admin: Admin, versionId?: string) {
  const deadline = Date.now() + 180_000;
  let token = "";
  let verified = 0, copiedFiles = 0, failed = 0;
  while (Date.now() < deadline && verified + failed < (versionId ? 3 : 20)) {
    const claim = await admin.rpc("claim_portal_drive_job", { requested_version: versionId ?? null });
    if (claim.error) throw claim.error;
    const job: Job | undefined = claim.data?.[0];
    if (!job) break;
    let phase = "source";
    try {
      const payload = await loadPayload(admin, job);
      const digest = createHash("sha256").update(payload.data).digest("hex");
      if (job.expected_sha256 && job.expected_sha256 !== digest) throw new Error("Invalid source digest");
      phase = "authorisation";
      token ||= await getAccessToken();
      phase = "reservation";
      const file = await reserve(admin, token, digest, payload);
      phase = "verification";
      const uploaded = await verifyOrUpload(token, file, payload, digest);
      phase = "receipt";
      const receipt = await admin.rpc("finish_portal_drive_job", {
        job_id: job.id, lease: job.lease_id, digest, failure: null,
      });
      if (receipt.error || receipt.data !== true) throw new Error("Receipt failed");
      verified++;
      if (uploaded) copiedFiles++;
    } catch {
      // Only record the stage. Provider messages may contain private information.
      const retry = await admin.rpc("finish_portal_drive_job", {
        job_id: job.id, lease: job.lease_id, digest: null, failure: phase,
      });
      if (retry.error) throw retry.error;
      failed++;
      if (versionId) break;
      token = "";
    }
  }
  return { verified, copiedFiles, failed };
}
