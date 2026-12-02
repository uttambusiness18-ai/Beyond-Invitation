"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import styles from "./ProductShareButton.module.css";

type ProductShareButtonProps = {
  productSlug: string;
  productName: string;
};

export default function ProductShareButton({ productSlug, productName }: ProductShareButtonProps) {
  const instanceId = useId();
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const linkInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [manualUrl, setManualUrl] = useState("");

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (manualUrl) {
      linkInput.current?.focus();
      linkInput.current?.select();
    }
  }, [manualUrl]);

  async function shareProduct() {
    if (inFlight.current || !mounted.current) return;
    inFlight.current = true;
    setBusy(true);
    setStatus("");
    setManualUrl("");

    const url = `${window.location.origin}/products/${encodeURIComponent(productSlug)}`;
    const data = { title: productName, url };

    try {
      if (typeof navigator.share === "function") {
        try {
          if (typeof navigator.canShare !== "function" || navigator.canShare(data)) {
            await navigator.share(data);
            if (mounted.current) setStatus("Share complete.");
            return;
          }
        } catch (error) {
          // Cancelling the native sheet must never trigger a clipboard write.
          if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return;
        }
      }

      if (!mounted.current) return;
      try {
        if (typeof navigator.clipboard?.writeText !== "function") throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(url);
        if (mounted.current) setStatus("Product link copied.");
      } catch {
        if (mounted.current) {
          setManualUrl(url);
          setStatus("Automatic sharing is unavailable. Copy this link to share it.");
        }
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className={styles.share} data-no-text-motion>
      <button
        type="button"
        className={styles.button}
        onClick={shareProduct}
        disabled={busy}
        aria-label={`Share ${productName}`}
        aria-busy={busy}
        aria-describedby={`${instanceId}-status`}
      >
        <Share2 size={15} strokeWidth={1.6} aria-hidden="true" />
        <span>{busy ? "Sharing…" : "Share"}</span>
      </button>
      <p
        id={`${instanceId}-status`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`${styles.status} ${manualUrl ? styles.manualStatus : ""}`}
      >
        {status}
      </p>
      {manualUrl && (
        <div className={styles.manual}>
          <label htmlFor={`${instanceId}-link`} className={styles.label}>Product link</label>
          <input
            ref={linkInput}
            id={`${instanceId}-link`}
            className={styles.input}
            type="text"
            readOnly
            value={manualUrl}
            onFocus={(event) => event.currentTarget.select()}
            aria-describedby={`${instanceId}-status`}
          />
        </div>
      )}
    </div>
  );
}
