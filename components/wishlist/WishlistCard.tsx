"use client";

import { useEffect, useRef, useState } from "react";
import Image from "@/components/ProductImage";
import Link from "next/link";
import { ImageOff, X } from "lucide-react";
import type { Product } from "@/types";
import { getProductQuantityRules } from "@/lib/product-quantity";
import { formatProductName } from "@/lib/product-name";
import { useCart } from "@/components/CartProvider";
import { Button, LinkButton } from "@/components/ui/button";
import ProductPrice from "@/components/ProductPrice";
import WishlistButton from "@/components/WishlistButton";
import { getMainProductImage } from "./product-image";
import styles from "./Wishlist.module.css";

export default function WishlistCard({
  product,
  onRemove,
  mode = "own",
  disabled = false,
}: {
  product: Product & { subject?: string };
  onRemove?: (slug: string, element: HTMLElement) => void;
  mode?: "own" | "shared";
  disabled?: boolean;
}) {
  const article = useRef<HTMLElement>(null);
  const { addItem } = useCart();
  const productName = formatProductName(product.name, product.printName);
  const [failedSrc, setFailedSrc] = useState("");
  const [added, setAdded] = useState(false);
  const adding = useRef(false);
  const confirmationTimeout = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const src = getMainProductImage(product.images);
  const { minimum } = getProductQuantityRules(product);
  const canPurchase = Number.isFinite(product.price) && product.price > 0;

  useEffect(
    () => () => {
      if (confirmationTimeout.current)
        clearTimeout(confirmationTimeout.current);
    },
    [],
  );

  function addToCart() {
    if (disabled || adding.current || !canPurchase) return;
    adding.current = true;
    addItem(product);
    setAdded(true);
    confirmationTimeout.current = setTimeout(() => {
      setAdded(false);
      adding.current = false;
      confirmationTimeout.current = null;
    }, 1500);
  }

  return (
    <article
      ref={article}
      data-wishlist-card={product.slug}
      className={styles.card}
    >
      <div className={styles.media}>
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${productName}`}
          className={styles.imageLink}
        >
          {src && src !== failedSrc ? (
            <Image
              src={src}
              alt={productName}
              fill
              sizes="(min-width:1152px) 251px, (min-width:1024px) calc(25vw - 38px), (min-width:768px) calc(33.333vw - 32px), (min-width:640px) calc(50vw - 34px), calc(50vw - 23px)"
              onError={() => setFailedSrc(src)}
              className={styles.image}
            />
          ) : (
            <div className={styles.placeholder}>
              <ImageOff aria-hidden="true" size={20} strokeWidth={1} />
              <span>Image coming soon</span>
            </div>
          )}
        </Link>
        {mode === "shared" ? (
          <WishlistButton
            productSlug={product.slug}
            className="absolute right-2 top-2 z-20"
          />
        ) : (
          <Button
            type="button"
            aria-label={`Remove ${productName} from wishlist`}
            isDisabled={disabled || !onRemove}
            className={styles.remove}
            onPress={() => {
              if (article.current) onRemove?.(product.slug, article.current);
            }}
          >
            <X aria-hidden="true" size={18} strokeWidth={2} />
          </Button>
        )}
      </div>
      <div className={styles.info}>
        <Link href={`/products/${product.slug}`} className={styles.nameLink}>
          <h2 className={styles.name}>{productName}</h2>
        </Link>
        <div className={styles.price}>
          <ProductPrice
            price={product.price}
            mrp={product.mrp}
            variant="card"
          />
        </div>
      </div>
      <div className={styles.purchase}>
        {canPurchase ? (
          <Button
            type="button"
            onPress={addToCart}
            isDisabled={disabled || added}
            className={styles.cartButton}
            aria-label={`Add ${minimum} pieces of ${productName} to cart`}
          >
            <span role="status">{added ? "Added to cart" : "Add to cart"}</span>
          </Button>
        ) : (
          <LinkButton
            href={`/contact?product=${encodeURIComponent(product.slug)}`}
            className={styles.cartButton}
          >
            Enquire for price
          </LinkButton>
        )}
      </div>
    </article>
  );
}
