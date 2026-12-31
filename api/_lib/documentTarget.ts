import { getSupabaseAdmin, PortalHttpError } from "./server.js";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Require the same explicit project when issuing the URL and when publishing.
// Older clients omitted this field when asking for an upload URL.
export async function requireDocumentProject(
  admin: ReturnType<typeof getSupabaseAdmin>,
  selected: unknown,
) {
  if (typeof selected !== "string" || !uuid.test(selected)) {
    throw new PortalHttpError(400, "Refresh the page and choose a project for this PDF.");
  }
  const { data, error } = await admin.from("assignments")
    .select("id")
    .eq("id", selected)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new PortalHttpError(409, "Choose an active project for this PDF.");
  return data.id as string;
}

export function documentUploadFolder(documentId: string, assignmentId: string) {
  return `source/${documentId}/${assignmentId}`;
}

export function matchesDocumentTarget(path: string, documentId: string, assignmentId: string) {
  const folder = documentUploadFolder(documentId, assignmentId);
  return path.startsWith(folder + "/") && path.endsWith(".pdf") &&
    uuid.test(path.slice(folder.length + 1, -4));
}
