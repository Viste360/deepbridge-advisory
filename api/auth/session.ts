import type { IncomingMessage, ServerResponse } from "node:http";
import {
  getSupabaseAdmin,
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
    // Supabase supplies the actual sign-in time. Opening another tab or
    // refreshing the page must not advance the administrator's login label.
    const signedIn = actor.user.last_sign_in_at;
    const previous = actor.profile.last_login_at;
    if (actor.profile.role === "consultant" && signedIn &&
        Date.parse(signedIn) > (previous ? Date.parse(previous) : 0)) {
      try {
        const update = getSupabaseAdmin().from("portal_profiles")
          .update({ last_login_at: signedIn })
          .eq("id", actor.user.id).eq("role", "consultant").eq("access_status", "active");
        const { error } = await (previous
          ? update.eq("last_login_at", previous)
          : update.is("last_login_at", null));
        if (error) console.warn("Could not record the portal sign-in time.");
      } catch {
        // Updating the display timestamp must never prevent access.
        console.warn("Could not record the portal sign-in time.");
      }
    }
    return json(response, 200, {
      session: {
        user: { id: actor.user.id, email: actor.profile.email },
        role: actor.profile.role,
      },
    });
  } catch (error) {
    return handleApiError(response, error);
  }
}
