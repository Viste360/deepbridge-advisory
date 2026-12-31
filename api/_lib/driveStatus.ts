import type { getSupabaseAdmin } from "./server.js";

// Only called for rows already returned to a signed-in administrator.
export async function driveStatuses(
  admin: ReturnType<typeof getSupabaseAdmin>,
  category: "agreement" | "timesheet",
  ids: string[],
) {
  const statuses = new Map<string, "pending" | "synced" | "retry">();
  for (let offset = 0; offset < ids.length; offset += 80) {
    const batch = ids.slice(offset, offset + 80);
    const { data, error } = await admin.from("portal_drive_jobs")
      .select("record_id,artifact,saved_at,last_error")
      .eq("category", category).in("record_id", batch);
    if (error || !data) continue;
    for (const id of batch) {
      const jobs = data.filter(job => job.record_id === id);
      if (!jobs.length) continue;
      const complete = jobs.every(job => job.saved_at) &&
        new Set(jobs.map(job => job.artifact)).size === (category === "agreement" ? 2 : 1);
      statuses.set(id, complete ? "synced" : jobs.some(job => job.last_error) ? "retry" : "pending");
    }
  }
  return statuses;
}
