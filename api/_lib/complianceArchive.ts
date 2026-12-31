import { createHash } from "node:crypto";
import { getAccessToken, ensureGoogleDriveFolderPath, uploadDriveFile } from "./googleDrive.js";
import { getSupabaseAdmin } from "./server.js";

type Admin = ReturnType<typeof getSupabaseAdmin>;
type Submission = {
  id: string;
  consultant_id: string;
  requirement_id: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
};

async function readDrive(token: string, path: string) {
  const response = await fetch("https://www.googleapis.com/drive/v3/files/" + path, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Cannot verify Drive archive.");
  return response.json();
}

// Persist the provider's ID before transferring the bytes. A retry reuses it
// even when Drive created the file but its HTTP response was lost.
async function reserveId(admin: Admin, id: string, token: string) {
  const generated = await readDrive(token, "generateIds?count=1&space=drive");
  const fileId = generated.ids?.[0];
  if (typeof fileId !== "string" || !/^[\w-]+$/.test(fileId)) throw new Error("No archive ID.");
  const reserved = await admin.from("compliance_drive_archives")
    .update({ file_id: fileId }).eq("submission_id", id).eq("status", "syncing").is("file_id", null)
    .select("file_id").single();
  if (reserved.error || !reserved.data) throw new Error("Archive reservation failed.");
  return fileId;
}

export async function uploadApprovedFile(
  token: string, root: string, record: Submission, id: string, data: Buffer,
) {
  if (!data.length || data.length !== Number(record.size_bytes) || data.length > 10 * 1024 * 1024)
    throw new Error("Unexpected evidence length.");
  const sha256 = createHash("sha256").update(data).digest("hex");
  const parent = await ensureGoogleDriveFolderPath(token, root, ["Consultant compliance", record.consultant_id]);
  const filename = record.original_filename.replace(/[\\/:*?"<>|\p{Cc}]/gu, "-");
  await uploadDriveFile(token, parent, {
    id, filename, data, mimeType: record.mime_type,
    description: "Approved consultant evidence",
    appProperties: { submissionId: record.id, requirementId: record.requirement_id },
  });
  const result = await readDrive(token, encodeURIComponent(id) +
    "?supportsAllDrives=true&fields=id,parents,trashed,size,mimeType,sha256Checksum,appProperties");
  if (result.id !== id || result.trashed || result.sha256Checksum !== sha256 ||
      Number(result.size) !== data.length || !result.parents?.includes(parent) ||
      result.mimeType !== record.mime_type || result.appProperties?.submissionId !== record.id)
    throw new Error("Drive verification failed.");
  return sha256;
}

async function copyEvidence(admin: Admin, submissionId: string, existingId: string | null) {
  const root = process.env.GOOGLE_DRIVE_COMPLIANCE_FOLDER_ID?.trim();
  if (!root || !/^[\w-]+$/.test(root)) throw new Error("Compliance archive not configured.");
  const result = await admin.from("compliance_submissions")
    .select("id, consultant_id, requirement_id, storage_path, original_filename, mime_type, size_bytes")
    .eq("id", submissionId).eq("status", "accepted").eq("malware_scan_status", "clean")
    .not("reviewed_at", "is", null).not("reviewer_id", "is", null).is("superseded_at", null).single();
  const file: Submission | null = result.data;
  if (result.error || !file) throw new Error("An approved clean submission is required.");
  const [user, requirement, object, ...extra] = file.storage_path.split("/");
  if (user !== file.consultant_id || requirement !== file.requirement_id || extra.length ||
      !/^[\da-f-]{36}\.(pdf|jpg|jpeg|png)$/i.test(object ?? "") ||
      !["application/pdf", "image/jpeg", "image/png"].includes(file.mime_type))
    throw new Error("Unexpected evidence location.");
  const stored = await admin.storage.from("consultant-compliance").download(file.storage_path);
  if (stored.error || !stored.data) throw new Error("Evidence read failed.");
  const data = Buffer.from(await stored.data.arrayBuffer());
  const token = await getAccessToken();
  const id = existingId || await reserveId(admin, submissionId, token);
  return uploadApprovedFile(token, root, file, id, data);
}

export async function syncComplianceArchive(submissionId: string, admin = getSupabaseAdmin()) {
  const table = () => admin.from("compliance_drive_archives");
  const stale = new Date(Date.now() - 300000).toISOString();
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = new Date().toISOString();
    const claim = await table().update({ status: "syncing", updated_at: started })
      .eq("submission_id", submissionId)
      .or(`status.in.(pending,failed),and(status.eq.syncing,updated_at.lt.${stale})`)
      .select("file_id").maybeSingle();
    if (claim.error) return "failed";
    if (!claim.data) {
      const current = await table().select("status").eq("submission_id", submissionId).maybeSingle();
      return current.data?.status === "synced" ? "synced" : current.data?.status === "syncing" ? "syncing" : "failed";
    }
    try {
      const sha256 = await copyEvidence(admin, submissionId, claim.data.file_id);
      const synced = await table().update({ status: "synced", sha256, updated_at: new Date().toISOString() })
        .eq("submission_id", submissionId).eq("status", "syncing").eq("updated_at", started)
        .select("submission_id").single();
      if (!synced.error && synced.data) return "synced";
    } catch {
      // Do not log filenames, tokens or provider responses containing personal data.
    }
    await table().update({ status: "failed", updated_at: new Date().toISOString() })
      .eq("submission_id", submissionId).eq("status", "syncing").eq("updated_at", started);
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 750));
  }
  return "failed";
}
