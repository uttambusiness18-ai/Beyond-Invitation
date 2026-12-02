"use client";

import { formatProductName } from "@/lib/product-name";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NavigationFeedback } from "@/components/NavigationLink";
import type { Product } from "@/types";

const MAX_DROPDOWN_RESULTS = 6;

type SearchBarProps = {
  onNavigate?: () => void;
  resultsLayout?: "dropdown" | "inline";
};

export default function SearchBar({
  onNavigate,
  resultsLayout = "dropdown",
}: SearchBarProps) {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();

    if (!q) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });

        const data = (await res.json()) as { results: Product[] };

        if (!controller.signal.aborted) {
          setResults(data.results ?? []);
        }
      } catch (error) {
        const err = error as { name?: string };

        if (err.name !== "AbortError") {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const q = query.trim();
    if (!q) return;

    setOpen(false);
    onNavigate?.();
    startNavigation(() => router.push(`/search?q=${encodeURIComponent(q)}`));
  }

  function goToProduct(slug: string) {
    setOpen(false);
    setQuery("");
    onNavigate?.();
    startNavigation(() => router.push(`/products/${slug}`));
  }

  const shown = results.slice(0, MAX_DROPDOWN_RESULTS);
  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative w-full">
      <NavigationFeedback pending={navigating} />
      <form role="search" action="/search" onSubmit={handleSubmit}>
        <div className="flex items-center gap-1 rounded-full border border-neutral-300 bg-white p-1 shadow-sm transition-colors focus-within:border-carbon focus-within:ring-2 focus-within:ring-carbon/10">
          <input
            type="search"
            name="q"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setLoading(Boolean(e.target.value.trim()));
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search cards"
            aria-label="Search products"
            className="min-w-0 flex-1 rounded-full bg-transparent py-2 pl-3 pr-1 text-base text-ink placeholder:text-neutral-600 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search products"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-carbon px-4 text-sm font-semibold text-white transition-colors hover:bg-carbon-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-carbon focus-visible:ring-offset-2 lg:px-3"
          >
            <span className="lg:sr-only">Search</span>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
              className="hidden lg:block"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>
        </div>
      </form>

      {showDropdown && (
        <div
          className={`mt-2 w-full min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white text-ink ${
            resultsLayout === "inline"
              ? "relative"
              : "absolute left-0 top-full z-50 shadow-[0_16px_44px_rgba(0,0,0,0.12)] 2xl:w-80"
          }`}
        >
          {loading && (
            <p role="status" className="px-4 py-3 text-base text-ink">
              Searching&hellip;
            </p>
          )}

          {!loading && shown.length === 0 && (
            <p role="status" className="break-words px-4 py-3 text-base text-ink">
              No products found for &ldquo;{query.trim()}&rdquo;
            </p>
          )}

          {!loading &&
            shown.map((product) => (
              <button
                key={product.slug}
                type="button"
                onClick={() => goToProduct(product.slug)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-neutral-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-neutral-100 text-lg">
                  {product.emoji}
                </span>

                <span className="min-w-0 flex-1 break-words text-base font-medium text-carbon">
                  {formatProductName(product.name, product.printName)}
                </span>
              </button>
            ))}

          {!loading && results.length > 0 && (
            <button
              type="button"
              onClick={handleSubmit}
              className="block w-full border-t border-neutral-200 bg-paper px-4 py-3 text-center text-base font-semibold text-carbon transition-colors hover:bg-neutral-100"
            >
              See all {results.length} results &#8594;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
