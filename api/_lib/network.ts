import type { IncomingMessage, ServerResponse } from "node:http";
import { findRoles } from "../../shared/networkRoles.js";
import { maxCvBytes, parseNetworkRequest, parseRegistration } from "../../shared/network.js";
import { enforceRateLimit, getSupabaseAdmin, json, PortalHttpError, readJsonBody, requirePortalUser } from "./server.js";

// 2 MiB PDF in base64 plus the existing text form, below the function limit.
export function validCv(value: unknown): value is string {
  if (typeof value !== "string" || value.length > Math.ceil(maxCvBytes / 3) * 4 || !value.startsWith("JVBERi")) return false;
  const bytes = Buffer.from(value, "base64");
  return bytes.length <= maxCvBytes && bytes.toString("base64") === value
    && bytes.subarray(0, 5).toString() === "%PDF-" && bytes.subarray(-1024).includes("%%EOF");
}

type Operation = "register_network_profile" | "manage_network_profiles";
type NetworkService = {
  authorize: (req: IncomingMessage, res: ServerResponse, admin: boolean) => Promise<void>;
  run: (operation: Operation, payload: object) => Promise<unknown>;
};

const live: NetworkService = {
  async authorize(req, res, admin) {
    if (admin) {
      await requirePortalUser(req, res, "admin");
    } else {
      await enforceRateLimit(req, "public", "network_registration", 10, 600);
    }
  },
  async run(operation, payload) {
    const { data, error } = await getSupabaseAdmin().rpc(operation, { payload });
    if (error) throw new Error("Network storage unavailable.");
    return data;
  },
};

export function networkHandler(admin: boolean, service: NetworkService = live) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return json(res, 405, { error: "Method not allowed." });
    }
    if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
      return json(res, 415, { error: "JSON required." });
    const origin = req.headers.origin;
    if (origin && URL.parse(origin)?.host !== req.headers.host)
      return json(res, 403, { error: "Invalid origin." });
    const limit = admin ? 16000 : Math.ceil(maxCvBytes / 3) * 4 + 16000;
    if (Number(req.headers["content-length"]) > limit) return json(res, 413, { error: "Request too large." });

    try {
      await service.authorize(req, res, admin);
      const input = await readJsonBody(req, limit).catch(() => null);
      if (!input || typeof input !== "object" || Array.isArray(input))
        return json(res, 400, { error: "Invalid request." });

      const { cv, ...form } = input;
      if (JSON.stringify(form).length > 16000 || (admin && cv !== undefined))
        return json(res, 400, { error: "Invalid request." });
      if (!admin) {
        const { profile, errors } = parseRegistration(form);
        if (input._gotcha || Object.keys(errors).length) return json(res, 422, { error: "Invalid profile." });
        if (cv !== undefined && !validCv(cv)) return json(res, 422, { error: "Invalid PDF." });
        await service.run("register_network_profile", cv === undefined ? profile : { ...profile, cv });
        return json(res, 202, { accepted: true });
      }
      const request = parseNetworkRequest(input);
      if (!request) return json(res, 400, { error: "Invalid selection." });
      const payload = request.action === "search" && request.query ? {
        ...request, matchingRoles: findRoles(request.query).flatMap(group => group.roles.map(item => item.id)),
      } : request;
      const result = await service.run("manage_network_profiles", payload);
      if (!result || typeof result !== "object") throw new Error("No response from database");
      return json(res, 200, result as Record<string, unknown>);
    } catch (error) {
      // Neither database errors nor profile details belong in response bodies or logs.
      if (error instanceof PortalHttpError) return json(res, error.status, { error: error.message });
      return json(res, 503, { error: "Network service unavailable." });
    }
  };
}
