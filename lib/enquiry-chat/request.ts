import "server-only";

/** A deadline also bounds streamed bodies and DB waits; no request is retried. */
export async function withEnquiryDeadline<T>(
  milliseconds: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Enquiry deadline exceeded"));
    }, milliseconds);
  });
  try {
    return await Promise.race([work(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export async function readEnquiryMessage(request: Request): Promise<string> {
  // Allow 2,000 Unicode code points even when surrogate pairs are JSON-escaped.
  const maxBytes = 32_768;
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    ) ||
    Number(request.headers.get("content-length")) > maxBytes ||
    !request.body
  ) {
    throw new Error("Invalid enquiry message");
  }
  return withEnquiryDeadline(3_000, async (signal) => {
    const reader = request.body!.getReader();
    const cancel = () => {
      void reader.cancel().catch(() => {});
    };
    signal.addEventListener("abort", cancel, { once: true });
    let text = "";
    let bytes = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) {
          cancel();
          throw new Error("Invalid enquiry message");
        }
        text += decoder.decode(value, { stream: true });
      }
      const body: unknown = JSON.parse(text + decoder.decode());
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new Error("Invalid enquiry message");
      const value = body as Record<string, unknown>;
      // Reject client-supplied IDs, history and instructions; Make owns the conversation.
      if (
        Object.keys(value).length !== 1 ||
        typeof value.message !== "string" ||
        Array.from(value.message).length > 2_000 ||
        !value.message.trim() ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value.message)
      ) {
        throw new Error("Invalid enquiry message");
      }
      return value.message.trim();
    } finally {
      signal.removeEventListener("abort", cancel);
      reader.releaseLock();
    }
  });
}

export function isSameOriginEnquiry(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return (
    origin === new URL(request.url).origin &&
    (!site || site === "same-origin" || site === "none")
  );
}
