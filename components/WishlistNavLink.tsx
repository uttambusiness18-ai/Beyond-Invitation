"use client";

import Link from "@/components/NavigationLink";
import { useWishlist } from "./WishlistProvider";

type WishlistNavLinkProps = {
  onNavigate?: () => void;
};

export default function WishlistNavLink({
  onNavigate,
}: WishlistNavLinkProps) {
  const { slugs } = useWishlist();
  const count = slugs.length;

  return (
    <Link
      href="/wishlist"
      onClick={onNavigate}
      aria-label={`Wishlist${count > 0 ? `, ${count} items` : ""}`}
      title="Wishlist"
      className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-carbon/10 bg-white text-carbon shadow-sm transition hover:border-carbon/25 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-carbon/15"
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
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 1 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>

      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 inline-flex min-h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-carbon px-1.5 py-0.5 text-xs font-extrabold leading-none text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
