import type { IncomingMessage, ServerResponse } from "node:http";
import { retiredQa } from "../../_lib/retiredQa.js";
import {
  getSupabaseAdmin,
  handleApiError,
  json,
  requirePortalUser,
} from "../../_lib/server.js";

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return json(response, 405, { error: "Method not allowed." });
  }
  try {
    await requirePortalUser(request, response, "admin");
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("documents")
      .select(
        "id, slug, title, description, category, sort_order, document_versions(id, version_label, original_filename, size_bytes, malware_scan_status, locked_at, effective_at, created_at, assignment_id, assignments(title, status))",
      )
      .not("id", "in", retiredQa.documents)
      .eq("portal_is_test", false)
      .eq("document_versions.portal_is_test", false)
      .order("sort_order")
      .order("created_at", {
        referencedTable: "document_versions",
        ascending: false,
      });
    if (error) throw error;
    return json(response, 200, {
      documents: data ?? [],
      scannerConfigured: Boolean(
        process.env.MALWARE_SCAN_PROVIDER?.trim() &&
          process.env.MALWARE_SCAN_SERVICE_URL?.trim() &&
          process.env.MALWARE_SCAN_TRIGGER_SECRET?.trim() &&
          process.env.MALWARE_SCAN_CALLBACK_SECRET?.trim(),
      ),
    });
  } catch (error) {
    return handleApiError(response, error);
  }
}
