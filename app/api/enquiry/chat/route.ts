import "server-only";

import {
  ENQUIRY_UNAVAILABLE,
  getEnquiryChatConfig,
  getEnquirySessionSecret,
  isEnquiryChatEnabled,
} from "@/lib/enquiry-chat/config";
import {
  acquireEnquiryChatGuard,
  releaseEnquiryChatGuard,
} from "@/lib/enquiry-chat/guard";
import {
  enquiryClientKey,
  enquirySessionCookie,
  newEnquirySession,
  readEnquirySession,
  type EnquirySession,
} from "@/lib/enquiry-chat/session";
import {
  isSameOriginEnquiry,
  readEnquiryMessage,
  withEnquiryDeadline,
} from "@/lib/enquiry-chat/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

function json(
  body: object,
  status = 200,
  session?: EnquirySession,
  retryAfter?: number,
) {
  const headers = new Headers({
    "Cache-Control": "private, no-store, max-age=0",
    "Netlify-CDN-Cache-Control": "no-store",
    "CDN-Cache-Control": "no-store",
    Vary: "Cookie, Origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (session) headers.set("Set-Cookie", enquirySessionCookie(session));
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return Response.json(body, { status, headers });
}

function disabled() {
  return json({ error: ENQUIRY_UNAVAILABLE }, 404);
}

/** Only the public boolean reaches the browser; pages can retain their existing cache policy. */
export async function GET() {
  return json({ enabled: isEnquiryChatEnabled() });
}

/** A reset rotates the server-generated ID; it does not send anything to Make. */
export async function DELETE(request: Request) {
  if (!isEnquiryChatEnabled()) return disabled();
  if (!isSameOriginEnquiry(request))
    return json({ error: "Please use the chat on this website." }, 403);
  try {
    return json(
      { reset: true },
      200,
      newEnquirySession(getEnquirySessionSecret()),
    );
  } catch {
    return json({ error: ENQUIRY_UNAVAILABLE }, 503);
  }
}

export async function POST(request: Request) {
  if (!isEnquiryChatEnabled()) return disabled();
  if (!isSameOriginEnquiry(request))
    return json({ error: "Please use the chat on this website." }, 403);
  let message: string;
  try {
    message = await readEnquiryMessage(request);
  } catch {
    return json(
      { error: "Please send a text message of 1 to 2,000 characters." },
      400,
    );
  }

  let session: EnquirySession | undefined;
  let cookieSession: EnquirySession | undefined;
  let leaseId: string | undefined;
  // An uncertain upstream outcome may still be processing. Leave its lease to expire.
  let completed = false;
  try {
    const config = getEnquiryChatConfig();
    session = readEnquirySession(request.headers, config.secret) ?? undefined;
    if (!session) {
      session = newEnquirySession(config.secret);
      cookieSession = session;
    }
    // Do not reissue existing cookies: a delayed response must not undo another
    // tab's successful New conversation. Sessions already have absolute expiry.
    const allowance = await withEnquiryDeadline(4_000, (signal) =>
      acquireEnquiryChatGuard(
        {
          sessionId: session!.id,
          clientKey: enquiryClientKey(request.headers, config.secret),
          dailyLimit: config.dailyLimit,
        },
        signal,
      ),
    );
    if (!allowance.allowed) {
      const error =
        allowance.reason === "busy"
          ? "Your previous message is still being handled. Please wait a moment before sending another."
          : allowance.reason === "daily"
            ? "Our AI assistant has reached today's request limit. Please contact our team for product help."
            : "You've sent several messages recently. Please wait before trying again, or contact our team.";
      return json(
        { error },
        allowance.reason === "busy" ? 409 : 429,
        cookieSession,
        allowance.retryAfter,
      );
    }
    leaseId = allowance.leaseId;

    const reply = await withEnquiryDeadline(
      config.timeoutMs,
      async (signal) => {
        const response = await fetch(config.webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-make-apikey": config.apiKey,
          },
          body: JSON.stringify({ message, conversationId: session!.id }),
          signal,
          cache: "no-store",
          redirect: "error",
        });
        if (!response.ok) {
          // Discard provider errors rather than exposing internal text.
          void response.body?.cancel().catch(() => {});
          completed = true;
          throw new Error("Enquiry unavailable");
        }
        const text = await response.text();
        if (!text.trim() || text.trim() === "Accepted")
          throw new Error("Enquiry unavailable");
        completed = true;
        if (
          text.length > 64_000 ||
          [config.apiKey, config.webhookUrl, config.secret].some(
            (privateValue) => text.includes(privateValue),
          )
        ) {
          throw new Error("Enquiry unavailable");
        }
        return text;
      },
    );
    return json({ reply }, 200, cookieSession);
  } catch {
    // No request bodies, provider payloads, credentials or conversation logs.
    return json({ error: ENQUIRY_UNAVAILABLE }, 503, cookieSession);
  } finally {
    if (session && leaseId && completed) {
      try {
        await withEnquiryDeadline(3_000, (signal) =>
          releaseEnquiryChatGuard(session!.id, leaseId!, signal),
        );
      } catch {
        // A failed release is safe: the durable lease expires after 120 seconds.
      }
    }
  }
}
