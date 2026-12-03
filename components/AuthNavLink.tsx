"use client";

import Link from "@/components/NavigationLink";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { safeAuthRedirect } from "@/lib/auth";

export default function AuthNavLink({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const { user } = useAuth();
  const pathname = usePathname();
  const href = user
    ? "/account"
    : `/sign-in?next=${encodeURIComponent(safeAuthRedirect(pathname))}`;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-label={user ? "My account" : "Sign in"}
      title={user ? "My account" : "Sign in"}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-carbon/10 bg-white text-carbon shadow-sm transition hover:border-carbon/25 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-carbon/15"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
      </svg>
    </Link>
  );
}
