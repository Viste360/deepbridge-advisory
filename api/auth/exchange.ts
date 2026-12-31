import type { IncomingMessage, ServerResponse } from "node:http";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createPortalAuthClient } from "../_lib/authCookies.js";
import { consumePortalNextCookie } from "../_lib/portalNextCookie.js";
import {
  enforceRateLimit,
  getSupabaseAdmin,
  handleApiError,
  json,
  PortalHttpError,
  readJsonBody,
} from "../_lib/server.js";

const invalidLink = () => new PortalHttpError(401, "The secure link is invalid or has expired.");

// Only an unconsumed consultant invitation may use the fragment hand-off.
// Verify the access token with Auth, rotate the refresh token and ensure both
// resolve to the same invited account before returning any session cookies.
async function exchangeInvite(request: IncomingMessage, auth: ReturnType<typeof createPortalAuthClient>, input: unknown) {
  const origin = request.headers.origin;
  if (!origin || new URL(origin).host !== request.headers.host ||
      (process.env.NODE_ENV === "production" && !origin.startsWith("https://")) ||
      request.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new PortalHttpError(403, "Use the portal invitation link.");
  if (!input || typeof input !== "object") throw invalidLink();
  const { accessToken, refreshToken } = input as Record<string, unknown>;
  if (typeof accessToken !== "string" || !accessToken || accessToken.length > 16384 ||
      typeof refreshToken !== "string" || !refreshToken || refreshToken.length > 1024) throw invalidLink();
  await enforceRateLimit(request, "invite", "invite_exchange", 30, 600);
  const admin = getSupabaseAdmin();
  const identity = await admin.auth.getUser(accessToken);
  const user = identity.data.user;
  if (identity.error || !user?.email_confirmed_at || !user.email) throw invalidLink();
  const { data: profile, error } = await admin.from("portal_profiles").select("id")
    .eq("id", user.id).eq("email", user.email).eq("role", "consultant")
    .eq("access_status", "active").maybeSingle();
  if (error || !profile) throw invalidLink();
  const pending = await admin.from("portal_invitations").select("id")
    .eq("email", user.email).eq("role", "consultant").is("revoked_at", null)
    .is("accepted_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (pending.error || !pending.data) throw invalidLink();
  const result = await auth.auth.refreshSession({ refresh_token: refreshToken });
  if (result.error || !result.data.user?.email_confirmed_at || result.data.user.id !== user.id ||
      result.data.user.email !== user.email || result.data.session?.user.id !== user.id) throw invalidLink();
  return result;
}

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return json(response, 405, { error: "Method not allowed." });
  }
  try {
    const body = await readJsonBody(request);
    const code = typeof body.code === "string" ? body.code : "";
    const tokenHash =
      typeof body.tokenHash === "string" ? body.tokenHash.trim() : "";
    const type = typeof body.type === "string" ? body.type.trim() : "";
    if (body.invite && (code || tokenHash || type)) throw invalidLink();
    if (!body.invite && !code && (!tokenHash || !type))
      throw new PortalHttpError(400, "Sign-in verification is missing.");

    const auth = createPortalAuthClient(request, response);
    const { data, error } = body.invite
      ? await exchangeInvite(request, auth, body.invite)
      : code
      ? await auth.auth.exchangeCodeForSession(code)
      : await auth.auth.verifyOtp({
          token_hash: tokenHash,
          type: type as EmailOtpType,
        });
    if (error || !data.session || !data.user) throw invalidLink();
    if (data.user.email && data.user.email_confirmed_at) {
      const now = new Date().toISOString();
      const accepted = await getSupabaseAdmin().from("portal_invitations")
        .update({ accepted_at: now }).eq("email", data.user.email)
        .is("accepted_at", null).is("revoked_at", null).gt("expires_at", now)
        .select("id").maybeSingle();
      if (accepted.error) throw accepted.error;
      if (body.invite && !accepted.data) throw invalidLink();
    }
    return json(response, 200, {
      authenticated: true,
      next: consumePortalNextCookie(request, response),
    });
  } catch (error) {
    response.removeHeader("Set-Cookie");
    return handleApiError(response, error);
  }
}
