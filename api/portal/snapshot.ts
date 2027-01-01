import type { IncomingMessage, ServerResponse } from "node:http";
import { retiredQa } from "../_lib/retiredQa.js";
import {
  getSupabaseForUser,
  handleApiError,
  json,
  requirePortalUser,
} from "../_lib/server.js";

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return json(response, 405, { error: "Method not allowed." });
  }
  try {
    const actor = await requirePortalUser(request, response);
    const supabase = getSupabaseForUser(actor.accessToken);
    const [
      profile,
      assignment,
      documents,
      compliance,
      tasks,
      audit,
    ] = await Promise.all([
      supabase
        .from("portal_profiles")
        .select("*")
        .eq("id", actor.user.id)
        .single(),
      supabase
        .from("portal_assignment_summary")
        .select("*")
        .not("id", "in", retiredQa.projects)
        .eq("portal_is_test", false)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("portal_document_summary")
        .select("*")
        .neq("status", "superseded")
        .eq("portal_is_test", false)
        .order("sort_order"),
      supabase
        .from("portal_compliance_summary")
        .select("*")
        .not("consultant_id", "in", retiredQa.consultants)
        .eq("portal_is_test", false)
        .order("sort_order"),
      // The summary view omits consultant_id. Use the same projection with
      // the signed-in admin's RLS client so we can exclude retired tasks.
      actor.profile.role === "admin"
        ? supabase
            .from("onboarding_tasks")
            .select("id, title, description, complete, internal, sort_order")
            .not("consultant_id", "in", retiredQa.consultants)
            .eq("portal_is_test", false)
            .order("sort_order")
        : supabase
            .from("portal_onboarding_summary")
            .select("*")
            .eq("portal_is_test", false)
            .order("sort_order"),
      supabase
        .from("audit_events")
        .select("id, action, object_type, object_id, created_at, actor_label")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    const error = [
      profile.error,
      assignment.error,
      documents.error,
      compliance.error,
      tasks.error,
      audit.error,
    ].find(Boolean);
    if (error) throw error;
    return json(response, 200, {
      profile: profile.data,
      assignment: assignment.data,
      documents: documents.data,
      compliance: compliance.data,
      tasks: tasks.data,
      audit: audit.data,
    });
  } catch (error) {
    return handleApiError(response, error);
  }
}
