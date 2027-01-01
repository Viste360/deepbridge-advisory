import type { IncomingMessage, ServerResponse } from "node:http";
import { getSupabaseAdmin, getSupabaseForUser, handleApiError, json, requirePortalUser } from "../_lib/server.js";
import { driveStatuses } from "../_lib/driveStatus.js";
import { timesheetSelection, toTimesheet, type TimesheetRow } from "../_lib/timesheets.js";

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return json(response, 405, { error: "Method not allowed." });
  }
  try {
    const actor = await requirePortalUser(request, response);
    const client = getSupabaseForUser(actor.accessToken);
    // Both the review queue and CSV export use this same RLS-scoped list.
    let query = client.from("timesheets").select(timesheetSelection)
      .eq("portal_is_test", false);
    if (actor.profile.role !== "admin") query = query.eq("consultant_id", actor.user.id);
    const [timesheets, assignments] = await Promise.all([
      query.order("week_start", { ascending: false }).order("created_at", { ascending: false }),
      client.from("assignments").select("id, title, programme")
        .eq("status", "active").eq("portal_is_test", false).order("title"),
    ]);
    if (timesheets.error) throw timesheets.error;
    if (assignments.error) throw assignments.error;
    const sheets = (timesheets.data as TimesheetRow[]).map(toTimesheet);
    const archive = actor.profile.role === "admin"
      ? await driveStatuses(getSupabaseAdmin(), "timesheet", sheets.filter(s => s.status === "approved").map(s => s.id))
      : null;
    return json(response, 200, {
      timesheets: sheets.map(sheet => ({ ...sheet, driveStatus: archive?.get(sheet.id) })),
      assignments: assignments.data ?? [],
    });
  } catch (error) {
    return handleApiError(response, error);
  }
}
