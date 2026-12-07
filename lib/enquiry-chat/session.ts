import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const ENQUIRY_SESSION_COOKIE = "bi_enquiry_session";
const SESSION_SECONDS = 24 * 60 * 60;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type EnquirySession = { id: string; expires: number; token: string };

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`enquiry-session:${payload}`)
    .digest("base64url");
}

export function newEnquirySession(
  secret: string,
  now = Date.now(),
): EnquirySession {
  const id = randomUUID();
  const expires = Math.floor(now / 1000) + SESSION_SECONDS;
  const payload = `v1.${id}.${expires}`;
  return { id, expires, token: `${payload}.${sign(payload, secret)}` };
}

export function readEnquirySession(
  headers: Headers,
  secret: string,
  now = Date.now(),
): EnquirySession | null {
  const values = (headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${ENQUIRY_SESSION_COOKIE}=`));
  if (values.length !== 1) return null;
  const token = values[0].slice(ENQUIRY_SESSION_COOKIE.length + 1);
  if (token.length > 200) return null;
  const [version, id, rawExpires, signature, extra] = token.split(".");
  if (
    version !== "v1" ||
    !id ||
    !UUID.test(id) ||
    !/^\d{10}$/.test(rawExpires ?? "") ||
    !/^[A-Za-z0-9_-]{43}$/.test(signature ?? "") ||
    extra !== undefined
  )
    return null;
  const expires = Number(rawExpires);
  const seconds = Math.floor(now / 1000);
  if (expires <= seconds || expires > seconds + SESSION_SECONDS) return null;
  const expected = sign(`${version}.${id}.${rawExpires}`, secret);
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected)))
    return null;
  return { id, expires, token };
}

export function enquirySessionCookie(
  session: EnquirySession,
  now = Date.now(),
): string {
  return `${ENQUIRY_SESSION_COOKIE}=${session.token}; Path=/api/enquiry/chat; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, session.expires - Math.floor(now / 1000))}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function enquiryClientKey(headers: Headers, secret: string): string {
  // Netlify supplies this connecting IP. Never trust client-controlled X-Forwarded-For.
  // Missing/invalid headers share a bucket (including local development), failing closed.
  // These reserved variables are available in Netlify Functions; NETLIFY is not guaranteed.
  const candidate =
    process.env.SITE_ID && process.env.SITE_NAME
      ? headers.get("x-nf-client-connection-ip")?.trim()
      : undefined;
  const address =
    candidate && isIP(candidate) ? candidate : "shared-local-or-unknown";
  return createHmac("sha256", secret)
    .update(`enquiry-client:${address}`)
    .digest("hex");
}
