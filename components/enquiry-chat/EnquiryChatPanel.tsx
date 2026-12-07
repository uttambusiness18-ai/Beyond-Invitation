"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import SafeReply from "./SafeReply";

type Message = { role: "user" | "assistant"; text: string };
const UNAVAILABLE = "Our AI product assistant is unavailable right now. Please try again later or contact our team for help.";
const MAX_MESSAGE_LENGTH = 2_000;

export default function EnquiryChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState<"message" | "reset" | null>(null);
  const [error, setError] = useState("");
  const [mobileViewport, setMobileViewport] = useState<{ height: number; top: number } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const characterCount = Array.from(draft).length;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      inFlight.current?.abort();
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) {
      setMobileViewport(null);
      return;
    }
    function updateViewport() {
      setMobileViewport(window.innerWidth < 640 && viewport && viewport.height > 0
        ? { height: viewport.height, top: Math.max(0, viewport.offsetTop) }
        : null);
    }
    // Mobile keyboards can shrink only the visual viewport, leaving 100dvh
    // unchanged. Follow that viewport so the composer stays above the keyboard.
    viewport.addEventListener("resize", updateViewport);
    viewport.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    updateViewport();
    return () => {
      viewport.removeEventListener("resize", updateViewport);
      viewport.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
    };
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!open || !scroll) return;
    if (messages[messages.length - 1]?.role === "assistant" && latestRef.current) {
      scroll.scrollTop += latestRef.current.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    } else {
      scroll.scrollTop = scroll.scrollHeight;
    }
  }, [messages, waiting, error, open]);

  async function request(kind: "message" | "reset") {
    const message = draft.trim();
    if (inFlight.current) return;
    if (kind === "message" && (!message || Array.from(message).length > MAX_MESSAGE_LENGTH)) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setWaiting(kind);
    setError("");
    if (kind === "message") {
      setMessages((current) => [...current, { role: "user", text: message }]);
      setDraft("");
    }
    // Longer than the bounded server request; never automatically resend a paid call.
    const timeout = window.setTimeout(() => controller.abort(), 50_000);
    try {
      const response = await fetch("/api/enquiry/chat", {
        method: kind === "message" ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        ...(kind === "message" ? { body: JSON.stringify({ message }) } : {}),
      });
      const data: unknown = await response.json();
      if (!mounted.current) return;
      if (!response.ok) {
        const readable = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : UNAVAILABLE;
        setError(readable || UNAVAILABLE);
        return;
      }
      if (kind === "reset") {
        if (!data || typeof data !== "object" || !("reset" in data) || data.reset !== true) throw new Error("Invalid response");
        setMessages([]);
        setDraft("");
      } else {
        if (!data || typeof data !== "object" || !("reply" in data) || typeof data.reply !== "string" || !data.reply.trim() || data.reply.trim() === "Accepted") throw new Error("Invalid response");
        setMessages((current) => [...current, { role: "assistant", text: data.reply as string }]);
      }
    } catch {
      if (mounted.current) setError(UNAVAILABLE);
    } finally {
      window.clearTimeout(timeout);
      inFlight.current = null;
      if (mounted.current) {
        setWaiting(null);
        if (dialogRef.current?.open) inputRef.current?.focus();
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void request("message");
  }

  return (
    <dialog
      ref={dialogRef}
      id="enquiry-chat-panel"
      aria-labelledby="enquiry-chat-title"
      aria-describedby="enquiry-chat-disclosure"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={onClose}
      style={mobileViewport ? { height: mobileViewport.height, top: mobileViewport.top, bottom: "auto" } : undefined}
      className={`${open ? "flex" : "hidden"} fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-paper p-0 text-carbon shadow-2xl backdrop:bg-carbon/25 sm:bottom-5 sm:left-auto sm:right-5 sm:top-auto sm:h-[min(700px,calc(100dvh-2.5rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-gold/30`}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 bg-carbon px-4 py-4 text-paper">
        <div>
          <h2 id="enquiry-chat-title" className="text-base font-semibold">Beyond Invitation</h2>
          <p className="text-xs text-paper/85">AI product assistant</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close product chat" className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl hover:bg-paper/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">&times;</button>
      </header>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gold/25 px-4 py-2 text-xs">
        <Link href="/contact" onClick={onClose} className="py-2 font-semibold underline underline-offset-2">Contact our team</Link>
        <button type="button" disabled={!!waiting} onClick={() => void request("reset")} className="rounded-lg border border-carbon/20 px-3 py-2 font-semibold hover:bg-ivory focus-visible:outline focus-visible:outline-2 disabled:opacity-50">New conversation</button>
      </div>
      <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <p id="enquiry-chat-disclosure" className="rounded-xl border border-gold/20 bg-ivory p-3 text-sm leading-relaxed">
          Ask our AI assistant about products, designs and ordering. This chat does not submit an enquiry. For personal help or a consultation, contact our team.
        </p>
        <div role="log" aria-label="Product conversation" aria-live="polite" aria-relevant="additions" className="mt-4 space-y-4">
          {messages.map((message, index) => (
            <div key={index} ref={index === messages.length - 1 ? latestRef : undefined} className={message.role === "user" ? "ml-8" : "mr-1"}>
              <p className="mb-1 text-xs font-semibold text-ink-mid">{message.role === "user" ? "You" : "AI assistant"}</p>
              <div className={`whitespace-pre-wrap break-words rounded-xl px-3 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] ${message.role === "user" ? "bg-carbon text-paper" : "border border-gold/20 bg-ivory text-carbon"}`}>
                {message.role === "assistant" ? <SafeReply text={message.text} /> : message.text}
              </div>
            </div>
          ))}
        </div>
        {waiting && <p role="status" className="mt-4 text-sm text-ink-mid">{waiting === "reset" ? "Starting a new conversation…" : "Waiting for the AI assistant…"}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl border border-carbon/20 bg-white p-3 text-sm leading-relaxed">{error}</p>}
      </div>
      <div className="shrink-0 border-t border-gold/25 bg-paper px-4 pt-3" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))" }}>
        <form onSubmit={submit} aria-busy={!!waiting} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="enquiry-chat-message" className="sr-only">Your product question</label>
            <textarea
              ref={inputRef}
              id="enquiry-chat-message"
              name="message"
              rows={2}
              value={draft}
              disabled={!!waiting}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void request("message");
                }
              }}
              aria-describedby="enquiry-chat-privacy enquiry-chat-count"
              aria-invalid={characterCount > MAX_MESSAGE_LENGTH}
              autoComplete="off"
              placeholder="Ask about a product or design"
              className="block max-h-36 min-h-12 w-full resize-y rounded-xl border border-carbon/25 bg-ivory px-3 py-2 text-base text-carbon placeholder:text-ink-light focus:outline focus:outline-2 focus:outline-carbon disabled:opacity-60"
            />
          </div>
          <button type="submit" disabled={!!waiting || !draft.trim() || characterCount > MAX_MESSAGE_LENGTH} className="min-h-12 shrink-0 rounded-xl bg-carbon px-4 py-3 text-sm font-semibold text-paper hover:bg-maroon-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-carbon disabled:cursor-not-allowed disabled:opacity-40">Send</button>
        </form>
        <p id="enquiry-chat-count" className="mt-1 text-right text-xs text-ink-mid">{characterCount.toLocaleString()} / 2,000</p>
        <p id="enquiry-chat-privacy" className="mt-1 text-xs leading-relaxed text-ink-mid">AI answers may be imperfect. Please avoid personal and payment details.</p>
      </div>
    </dialog>
  );
}
