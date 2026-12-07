"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const EnquiryChatPanel = dynamic(() => import("./EnquiryChatPanel"), {
  ssr: false,
  loading: () => <span role="status" className="sr-only">Opening product chat</span>,
});

export default function EnquiryChatWidget() {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [bottom, setBottom] = useState(20);
  const [launcherVisible, setLauncherVisible] = useState(true);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    // Match the existing launcher's placement above the cookie notice.
    let notice: Element | null = null;
    const observer = new ResizeObserver(updatePosition);
    function updatePosition() {
      const next = document.querySelector('[aria-labelledby="cookie-consent-title"]');
      if (notice !== next) {
        if (notice) observer.unobserve(notice);
        notice = next;
        if (notice) observer.observe(notice);
      }
      const top = notice?.getBoundingClientRect().top;
      const navigationBottom = Math.max(0, document.querySelector("header.sticky")?.getBoundingClientRect().bottom ?? 0);
      const launcherHeight = launcherRef.current?.getBoundingClientRect().height || 48;
      // A tall mobile consent notice can fill the space below the sticky header.
      // Keep the transcript mounted while waiting for the visitor's cookie choice.
      setLauncherVisible(top === undefined || top - 12 - launcherHeight >= navigationBottom + 12);
      setBottom(top === undefined ? 20 : Math.max(20, Math.min(window.innerHeight - top + 12, window.innerHeight - 72)));
    }
    const mutations = new MutationObserver(updatePosition);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", updatePosition);
    document.addEventListener("transitionend", updatePosition);
    updatePosition();
    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("transitionend", updatePosition);
    };
  }, []);

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={hasOpened ? "enquiry-chat-panel" : undefined}
        onClick={() => { setHasOpened(true); setOpen(true); }}
        style={{ bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))` }}
        className={`${launcherVisible ? "flex" : "hidden"} fixed right-4 z-[101] min-h-12 max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-gold/50 bg-carbon px-4 py-3 text-sm font-semibold text-paper shadow-lg transition-colors hover:bg-maroon-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-carbon sm:right-5`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5 shrink-0">
          <path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-10a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" strokeLinejoin="round" />
          <path d="M7 9h8M7 13h6" strokeLinecap="round" />
        </svg>
        Ask about our products
      </button>
      {hasOpened && <EnquiryChatPanel open={open} onClose={close} />}
    </>
  );
}
