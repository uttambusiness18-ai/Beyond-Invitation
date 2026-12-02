"use client";

import { Suspense, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWishlist } from "@/components/WishlistProvider";
import {
  parseSharedSlugs,
  sortWishlistProducts,
} from "@/lib/wishlist";
import type { Product } from "@/types";
import WishlistCard from "@/components/wishlist/WishlistCard";
import {
  WishlistMotion,
  useWishlistMotion,
} from "@/components/wishlist/WishlistMotion";
import WishlistSkeleton from "@/components/wishlist/WishlistSkeleton";
import WishlistEmpty from "@/components/wishlist/WishlistEmpty";
import WishlistToolbar from "@/components/wishlist/WishlistToolbar";
import UnavailableItems from "@/components/wishlist/UnavailableItems";
import SharedShortlist from "@/components/wishlist/SharedShortlist";
import { useWishlistProducts } from "@/components/wishlist/useWishlistProducts";
import {
  contentClass,
  gridClass,
  WishlistHeader,
  WishlistError,
} from "@/components/wishlist/WishlistUI";

function PersonalContent({
  products,
  loading,
  error,
  retry,
}: {
  products: Product[];
  loading: boolean;
  error: string;
  retry: () => void;
}) {
  const wishlist = useWishlist();
  const current = useRef(wishlist);
  current.current = wishlist;
  const motion = useWishlistMotion();
  const [removing, setRemoving] = useState<string | null>(null);
  const removeLock = useRef(false);
  const missingSlugs = wishlist.slugs.filter(
    (slug) => !products.some((product) => product.slug === slug),
  );
  const busy = wishlist.syncing || removing !== null;

  function remove(slug: string, element: HTMLElement) {
    if (busy || removeLock.current) return;
    removeLock.current = true;
    setRemoving(slug);
    motion.removeCard(element, () => {
      const latest = current.current;
      if (
        element.isConnected &&
        latest.ready &&
        !latest.syncing &&
        latest.slugs.includes(slug)
      )
        latest.removeItem(slug);
      removeLock.current = false;
      setRemoving(null);
    });
  }

  return (
    <main className={contentClass}>
      <WishlistHeader />
      {!wishlist.ready && wishlist.error ? (
        <WishlistError
          message="We could not load your saved wishlist."
          onRetry={wishlist.retry}
          disabled={wishlist.syncing}
          alert={false}
        />
      ) : !wishlist.ready || loading ? (
        <WishlistSkeleton />
      ) : error ? (
        <WishlistError message={error} onRetry={retry} />
      ) : wishlist.slugs.length === 0 ? (
        <WishlistEmpty />
      ) : (
        <>
          <WishlistToolbar
            products={products}
            slugs={wishlist.slugs}
            disabled={busy}
          />
          <div className={gridClass}>
            {products.map((product) => (
              <WishlistCard
                key={product.slug}
                product={product}
                onRemove={remove}
                disabled={busy}
              />
            ))}
          </div>
          <UnavailableItems slugs={missingSlugs} />
        </>
      )}
    </main>
  );
}

function PersonalWishlist() {
  const { slugs, ready } = useWishlist();
  const lookup = useWishlistProducts(slugs, ready);
  const products = sortWishlistProducts(lookup.products, slugs, "recent");
  const phase =
    !ready || lookup.loading
      ? "loading"
      : lookup.error
        ? "error"
        : slugs.length
          ? "products"
          : "empty";
  return (
    <WishlistMotion
      count={slugs.length}
      renderedSlugs={
        phase === "products" ? products.map(({ slug }) => slug) : []
      }
      phase={phase}
    >
      <PersonalContent
        {...lookup}
        products={products}
      />
    </WishlistMotion>
  );
}

function WishlistRoute() {
  const params = useSearchParams();
  return params.has("items") ? (
    <SharedShortlist slugs={parseSharedSlugs(params.get("items"))} />
  ) : (
    <PersonalWishlist />
  );
}

export default function WishlistPage() {
  return (
    <Suspense fallback={<WishlistSkeleton page />}>
      <WishlistRoute />
    </Suspense>
  );
}
