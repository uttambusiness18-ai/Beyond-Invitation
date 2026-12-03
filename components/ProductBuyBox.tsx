"use client";

import { useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";

import type { Product } from "@/types";
import {
  getProductQuantityRules,
  isPotliBagProduct,
} from "@/lib/product-quantity";
import { formatProductName } from "@/lib/product-name";

import { useCart } from "./CartProvider";
import ProductDeliveryCheck from "./ProductDeliveryCheck";
import ProductPurchaseNotes from "./ProductPurchaseNotes";
import ProductShareButton from "./ProductShareButton";
import WishlistButton from "./WishlistButton";
import styles from "./ProductBuyBox.module.css";

type ProductBuyBoxProduct = Product & {
  itemCode?: string;
  subject?: string;
};

export default function ProductBuyBox({
  product,
}: {
  product: ProductBuyBoxProduct;
}) {
  const { addItem } = useCart();
  const router = useRouter();

  /** Wedding boxes start at 25 and move in increments of 25. */
  const { minimum: minimumQuantity, step: quantityStep } =
    getProductQuantityRules(product);

  const [qty, setQty] = useState<number>(minimumQuantity);

  const [added, setAdded] = useState(false);

  const timeout = useRef<number | null>(null);

  /**
   * Reset the quantity when moving from one
   * product page to another.
   */
  useEffect(() => {
    setQty(minimumQuantity);
  }, [minimumQuantity, product.slug]);

  useEffect(() => {
    return () => {
      if (timeout.current !== null) {
        window.clearTimeout(timeout.current);
      }
    };
  }, []);

  function decreaseQuantity() {
    setQty((currentQuantity) =>
      Math.max(minimumQuantity, currentQuantity - quantityStep),
    );
  }

  function increaseQuantity() {
    setQty((currentQuantity) => currentQuantity + quantityStep);
  }

  function addToCart() {
    /**
     * Add the selected quantity in one dispatch.
     * Do not call addItem 50 or 100 times.
     */
    addItem(product, qty);
  }

  function handleAdd() {
    addToCart();
    setAdded(true);

    if (timeout.current !== null) {
      window.clearTimeout(timeout.current);
    }

    timeout.current = window.setTimeout(() => {
      setAdded(false);
      timeout.current = null;
    }, 1600);
  }

  function handleBuyNow() {
    addItem(product, qty, { openCart: false });
    router.push("/cart");
  }

  const hasPrice = Number.isFinite(product.price) && product.price > 0;

  return (
    <div className={styles.buyBox} data-product-buy-box data-no-text-motion>
      {hasPrice ? (
        <>
          <div className={styles.purchaseRow}>
            <div className={styles.quantity} role="group" aria-label="Quantity">
              <button
                type="button"
                onClick={decreaseQuantity}
                aria-label={`Decrease quantity by ${quantityStep}`}
                disabled={qty <= minimumQuantity}
                className={styles.quantityButton}
              >
                <Minus size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <output
                className={styles.quantityValue}
                aria-label="Quantity"
                aria-live="polite"
                aria-atomic="true"
              >
                {qty}
              </output>
              <button
                type="button"
                onClick={increaseQuantity}
                aria-label={`Increase quantity by ${quantityStep}`}
                className={styles.quantityButton}
              >
                <Plus size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              className={styles.addToCart}
            >
              <span aria-live="polite" aria-atomic="true">
                {added ? "Added to Cart" : "Add to Cart"}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleBuyNow}
            className={styles.buyNow}
          >
            Buy It Now
          </button>
        </>
      ) : (
        <>
          <Link
            href={`/contact?product=${encodeURIComponent(product.slug)}`}
            className={styles.enquiry}
          >
            Price on request
          </Link>
          <p className={styles.enquiryHelp}>
            Contact us with your pincode and quantity for pricing and an
            estimated delivery time.
          </p>
        </>
      )}
      <WishlistButton
        productSlug={product.slug}
        variant="bar"
        className={styles.wishlist}
      />
      <ProductPurchaseNotes showPrinting={!isPotliBagProduct(product)} />
      {hasPrice && (
        <ProductDeliveryCheck
          key={product.slug}
          slug={product.slug}
          itemCode={product.itemCode}
          quantity={qty}
        />
      )}
      <ProductShareButton
        key={`share-${product.slug}`}
        productSlug={product.slug}
        productName={formatProductName(product.name, product.printName)}
      />
    </div>
  );
}
