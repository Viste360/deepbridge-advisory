import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

export function validCronRequest(request: IncomingMessage) {
  const secret = process.env.CRON_SECRET;
  const presented = Buffer.from(request.headers.authorization || "");
  const expected = Buffer.from("Bearer " + secret);
  return Boolean(secret) && presented.length === expected.length && timingSafeEqual(presented, expected);
}
