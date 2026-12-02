"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, Mail } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Button, LinkButton } from "@/components/ui/button";
import { buildWishlistShareUrl, normalizeWishlistSlugs } from "@/lib/wishlist";
import type { Product } from "@/types";
import styles from "./WishlistToolbar.module.css";

export default function WishlistToolbar({ products, slugs, disabled = false, shared = false }: {
  products: Product[];
  slugs: string[];
  disabled?: boolean;
  shared?: boolean;
}) {
  const { addItem } = useCart();
  const [origin, setOrigin] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [shareError, setShareError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [added, setAdded] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const shareLock = useRef(false);
  const addLock = useRef(false);
  const shareTimeout = useRef<number | null>(null);
  const addTimeout = useRef<number | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    setOrigin(window.location.origin);
    return () => {
      mounted.current = false;
      if (shareTimeout.current !== null) window.clearTimeout(shareTimeout.current);
      if (addTimeout.current !== null) window.clearTimeout(addTimeout.current);
    };
  }, []);

  const uniqueProducts = [...new Map(products.map((product) => [product.slug, product])).values()];
  const purchasable = uniqueProducts.filter((product) => Number.isFinite(product.price) && product.price > 0);
  const savedSlugs = normalizeWishlistSlugs(slugs);
  const unavailable = savedSlugs.filter((slug) => !uniqueProducts.some((product) => product.slug === slug)).length;
  const unpriced = uniqueProducts.length - purchasable.length;
  const shareUrl = origin ? buildWishlistShareUrl(origin, savedSlugs) : "";
  const shareLimit = savedSlugs.length > 40 ? " (first 40 designs)" : "";
  const emailHref = shareUrl
    ? `mailto:?subject=${encodeURIComponent("My Beyond Invitation wishlist")}&body=${encodeURIComponent(`Take a look at my saved designs${shareLimit}:\n${shareUrl}`)}`
    : undefined;

  function addAll() {
    if (disabled || addLock.current || !purchasable.length) return;
    addLock.current = true;
    setAdded(true);
    purchasable.forEach((product) => addItem(product));
    const skipped = [
      ...(unpriced ? [`${unpriced} unpriced ${unpriced === 1 ? "design" : "designs"}`] : []),
      ...(unavailable ? [`${unavailable} unavailable ${unavailable === 1 ? "design" : "designs"}`] : []),
    ];
    setCartMessage(`Added ${purchasable.length} ${purchasable.length === 1 ? "design" : "designs"} to cart at ${purchasable.length === 1 ? "its minimum quantity" : "their minimum quantities"}.${skipped.length ? ` Skipped ${skipped.join(" and ")}.` : ""}`);
    addTimeout.current = window.setTimeout(() => {
      addLock.current = false;
      if (mounted.current) setAdded(false);
      addTimeout.current = null;
    }, 1500);
  }

  async function share() {
    if (disabled || shareLock.current || !shareUrl) return;
    shareLock.current = true;
    setSharing(true);
    setShareMessage("");
    setShareError("");
    if (shareTimeout.current !== null) window.clearTimeout(shareTimeout.current);
    try {
      if (navigator.share && (navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches)) {
        await navigator.share({ title: "My Beyond Invitation wishlist", url: shareUrl });
        if (mounted.current) setShareMessage(`Wishlist link shared${shareLimit}.`);
      } else {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(shareUrl);
        if (mounted.current) setShareMessage(`Link copied${shareLimit}.`);
      }
      if (mounted.current) shareTimeout.current = window.setTimeout(() => setShareMessage(""), 2500);
    } catch (error) {
      if (mounted.current && !(error instanceof Error && error.name === "AbortError")) {
        setShareError("Sharing is unavailable. Copy the link below, or use the email button.");
      }
    } finally {
      shareLock.current = false;
      if (mounted.current) setSharing(false);
    }
  }

  return (
    <div data-motion="toolbar" className={styles.toolbar}>
      {!shared && savedSlugs.length > 0 && (
        <div className={styles.shareRow}>
          <span className={styles.shareLabel}>Share</span>
          <Button type="button" variant="ghost" size="icon" className={styles.iconButton}
            aria-label="Copy or share wishlist link" onPress={share} isDisabled={disabled || sharing || !shareUrl}>
            <Link2 aria-hidden="true" className="size-[18px]" strokeWidth={1.6} />
          </Button>
          <LinkButton variant="ghost" size="icon" className={styles.iconButton}
            href={emailHref} aria-label="Share wishlist by email" isDisabled={disabled || !emailHref}>
            <Mail aria-hidden="true" className="size-[18px]" strokeWidth={1.6} />
          </LinkButton>
        </div>
      )}
      <Button type="button" onPress={addAll} isDisabled={disabled || added || purchasable.length === 0}
        className={styles.addButton}>
        {added ? "Added to cart" : "Add all to cart"}
      </Button>
      {!purchasable.length && savedSlugs.length > 0 && <p className={styles.hint}>No priced designs are available to add.</p>}
      {cartMessage && <p role="status" className={styles.status}>{cartMessage}</p>}
      {shareMessage && <p role="status" className={styles.status}>{shareMessage}</p>}
      {shareError && (
        <div className={styles.shareFallback}>
          <p role="alert">{shareError}</p>
          <input type="url" readOnly value={shareUrl} aria-label="Wishlist sharing link"
            onFocus={(event) => event.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}
