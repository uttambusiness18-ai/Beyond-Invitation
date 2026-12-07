import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { COOKIE_NAME, COOKIE_VERSION } from "@/lib/cookie-consent";

export const SHOPPING_ENQUIRY_COOKIE = "beyond_enquiry_receipt";
const MAX_AGE = 24 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PURPOSE = "beyond-invitation:shopping-enquiry-receipt:v1:";

function cookieValues(request: Request, name: string) {
  return (request.headers.get("cookie") || "").split(";").flatMap((entry) => {
    const index = entry.indexOf("=");
    if (index < 0 || entry.slice(0, index).trim() !== name) return [];
    try {
      return [decodeURIComponent(entry.slice(index + 1).trim())];
    } catch {
      return [""];
    }
  });
}

function signature(payload: string) {
  // Separate this cookie's signature from any other use of the server key.
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) throw new Error("Enquiry receipt signing is unavailable.");
  return createHmac("sha256", key).update(PURPOSE).update(payload).digest();
}

function cookie(value: string, maxAge: number) {
  return `${SHOPPING_ENQUIRY_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function clearShoppingEnquiryCookie() {
  return cookie("", 0);
}

/** Called only after the enquiry has been saved (including successful retries). */
export async function createShoppingEnquiryCookie(
  request: Request,
  enquiryId: string,
): Promise<string | null> {
  if (
    request.headers.get("origin") !== new URL(request.url).origin ||
    !UUID.test(enquiryId)
  )
    return null;
  if (cookieValues(request, COOKIE_NAME).includes(`${COOKIE_VERSION}:declined`))
    return clearShoppingEnquiryCookie();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const identity = await Promise.race([
      (async () => {
        const auth = await getSupabaseAuthServerClient();
        const {
          data: { user },
          error,
        } = await auth.auth.getUser();
        if (error && error.name !== "AuthSessionMissingError") return null;
        return user?.id ?? "guest";
      })(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 3000);
      }),
    ]);
    // A failed identity check must never attach an account's enquiry to a guest.
    if (!identity || (identity !== "guest" && !UUID.test(identity)))
      return clearShoppingEnquiryCookie();
    const payload = Buffer.from(
      JSON.stringify({
        v: 1,
        id: enquiryId.toLowerCase(),
        owner: identity.toLowerCase(),
        expiresAt: Math.floor(Date.now() / 1000) + MAX_AGE,
      }),
    ).toString("base64url");
    return cookie(
      `${payload}.${signature(payload).toString("base64url")}`,
      MAX_AGE,
    );
  } catch {
    // Preserve enquiry success, but do not reuse an older browser contact receipt.
    return clearShoppingEnquiryCookie();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Returns only a signed, unexpired reference for this exact browser owner. */
export function readShoppingEnquiryReceipt(
  request: Request,
  owner: string,
): string | null {
  try {
    const values = cookieValues(request, SHOPPING_ENQUIRY_COOKIE);
    if (values.length !== 1 || values[0].length > 1024) return null;
    const parts = values[0].split(".");
    if (
      parts.length !== 2 ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
    )
      return null;
    const expected = signature(parts[0]);
    const supplied = Buffer.from(parts[1], "base64url");
    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    )
      return null;
    const value = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8"),
    );
    const now = Math.floor(Date.now() / 1000);
    if (
      value.v !== 1 ||
      typeof value.id !== "string" ||
      !UUID.test(value.id) ||
      typeof value.owner !== "string" ||
      value.owner !== owner.toLowerCase() ||
      !Number.isSafeInteger(value.expiresAt) ||
      value.expiresAt <= now ||
      value.expiresAt > now + MAX_AGE
    )
      return null;
    return value.id.toLowerCase();
  } catch {
    return null;
  }
}
