"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const EnquiryChatWidget = dynamic(() => import("./EnquiryChatWidget"), { ssr: false });

/** Read the runtime server flag without making the storefront layout dynamic. */
export default function EnquiryChatLoader() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    void fetch("/api/enquiry/chat", {
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (!controller.signal.aborted && data && typeof data === "object" && "enabled" in data) {
          setEnabled(data.enabled === true);
        }
      })
      .catch(() => { /* An unavailable configuration keeps the widget hidden. */ })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  return enabled ? <EnquiryChatWidget /> : null;
}
