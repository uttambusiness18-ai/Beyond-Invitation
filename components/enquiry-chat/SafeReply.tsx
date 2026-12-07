import type { ReactNode } from "react";

/** Plain text is escaped by React; only explicit, credential-free HTTPS URLs link. */
export default function SafeReply({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /https:\/\/[^\s<>"'`]+/gi;
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    const candidate = match[0].replace(/[.,;:!?\])}]+$/, "");
    parts.push(text.slice(offset, start));
    try {
      const url = new URL(candidate);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password || /[\u0000-\u001f\u007f\\]/.test(candidate)) {
        throw new Error("Unsafe link");
      }
      parts.push(
        <a key={start} href={url.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          {candidate}
        </a>,
      );
      parts.push(match[0].slice(candidate.length));
    } catch {
      parts.push(match[0]);
    }
    offset = start + match[0].length;
  }
  parts.push(text.slice(offset));
  return <>{parts}</>;
}
