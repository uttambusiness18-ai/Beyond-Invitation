"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ImageOff,
  Minus,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  useCart,
  type CartItem,
  type CartProduct,
} from "@/components/CartProvider";
import ProductImage from "@/components/ProductImage";
import { useCurrency } from "@/components/CurrencyProvider";
import CurrencySelector from "@/components/CurrencySelector";
import { useShippingQuote } from "@/components/useShippingQuote";
import { ORDER_NOTE_MAX_LENGTH } from "@/lib/cart-note";
import { lockBodyScroll } from "@/lib/body-scroll-lock";
import CheckoutButton from "@/components/checkout/CheckoutButton";
import { formatProductName } from "@/lib/product-name";
import { getProductCardImages } from "@/lib/product-card-media";
import {
  getProductQuantityRules,
  isPotliBagProduct,
} from "@/lib/product-quantity";
import { formatDeliveryEstimate } from "@/lib/shipping";
import {
  DELIVERY_COUNTRIES,
  getDeliveryCountry,
  getPostalCodeConfig,
  isValidPostalCode,
  normalizePostalCodeInput,
  postalCodeError,
} from "@/lib/postal-address";
import { useCartRecommendations } from "./useCartRecommendations";
import styles from "./CartDrawer.module.css";

function CartPhoto({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState("");
  return (
    <span className={styles.photo}>
      {src && failed !== src ? (
        <ProductImage
          src={src}
          alt={name}
          width={70}
          height={70}
          sizes="70px"
          storageTransform
          className={styles.photoImage}
          onError={() => setFailed(src)}
        />
      ) : (
        <span
          className={styles.photoFallback}
          role="img"
          aria-label="Product photo unavailable"
        >
          <ImageOff size={25} strokeWidth={1} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

function CartLine({ item }: { item: CartItem }) {
  const { formatPrice: money } = useCurrency();
  const { setQuantity, removeItem, closeCart } = useCart();
  const name = formatProductName(item.name, item.printName);
  const image = getProductCardImages([item.image])[0];
  return (
    <li className={styles.cartLine}>
      <Link
        href={`/products/${encodeURIComponent(item.slug)}`}
        onClick={closeCart}
        className={styles.photoLink}
        aria-label={`View ${name}`}
      >
        <CartPhoto src={image} name={name} />
      </Link>
      <div className={styles.itemDetails}>
        <Link
          href={`/products/${encodeURIComponent(item.slug)}`}
          onClick={closeCart}
          className={styles.itemName}
        >
          {name}
        </Link>
        {item.itemCode && (
          <p className={styles.itemCode}>Code: {item.itemCode}</p>
        )}
      </div>
      <p className={styles.unitPrice}>
        {item.mrp && item.mrp > item.price ? (
          <del>{money(item.mrp)}</del>
        ) : null}
        <strong>{money(item.price)}</strong>
        <span>/ piece</span>
      </p>
      <div className={styles.itemControls}>
        <div
          className={styles.quantity}
          role="group"
          aria-label={`Quantity for ${name}`}
        >
          <button
            type="button"
            disabled={item.quantity <= item.minimumQuantity}
            aria-label={`Decrease quantity of ${name} by ${item.quantityStep}`}
            onClick={() =>
              setQuantity(
                item.slug,
                Math.max(
                  item.minimumQuantity,
                  item.quantity - item.quantityStep,
                ),
              )
            }
          >
            <Minus size={13} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <output aria-label={`Quantity of ${name}`} aria-live="polite">
            {item.quantity}
          </output>
          <button
            type="button"
            aria-label={`Increase quantity of ${name} by ${item.quantityStep}`}
            onClick={() =>
              setQuantity(item.slug, item.quantity + item.quantityStep)
            }
          >
            <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => removeItem(item.slug)}
          className={styles.removeButton}
          aria-label={`Remove ${name} from cart`}
        >
          <Trash2 size={16} strokeWidth={1.25} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

type RecommendationsProps = ReturnType<typeof useCartRecommendations> & {
  mobile?: boolean;
};

function Recommendations({
  recommendations,
  status,
  retry,
  mobile,
}: RecommendationsProps) {
  const { formatPrice: money } = useCurrency();
  const { addItem, closeCart } = useCart();
  return (
    <section
      className={
        mobile ? styles.mobileRecommendations : styles.recommendationPane
      }
      aria-label="You may also like"
    >
      {mobile && (
        <h3 className={styles.mobileRecommendationTitle}>You may also like</h3>
      )}
      {status === "idle" || status === "loading" ? (
        <div className={styles.recommendationStatus} role="status">
          Finding more designs
          <span className={styles.loadingDots} aria-hidden="true">
            …
          </span>
        </div>
      ) : status === "error" ? (
        <div className={styles.recommendationStatus}>
          <p>We couldn’t load more designs.</p>
          <button type="button" onClick={retry} className={styles.textButton}>
            Try again
          </button>
        </div>
      ) : recommendations.length === 0 ? (
        <div className={styles.recommendationStatus}>
          <p>Discover more designs in our collection.</p>
          <Link
            href="/wedding-cards"
            onClick={closeCart}
            className={styles.textButton}
          >
            Explore the collection
          </Link>
        </div>
      ) : (
        <ul className={styles.recommendationList}>
          {recommendations.map((product: CartProduct) => {
            const name = formatProductName(product.name, product.printName);
            const { minimum } = getProductQuantityRules(product);
            return (
              <li key={product.slug} className={styles.recommendation}>
                <Link
                  href={`/products/${encodeURIComponent(product.slug)}`}
                  onClick={closeCart}
                  className={styles.photoLink}
                  aria-label={`View ${name}`}
                >
                  <CartPhoto
                    src={getProductCardImages(product.images)[0]}
                    name={name}
                  />
                </Link>
                <div className={styles.recommendationDetails}>
                  <Link
                    href={`/products/${encodeURIComponent(product.slug)}`}
                    onClick={closeCart}
                    className={styles.recommendationName}
                  >
                    {name}
                  </Link>
                  <p className={styles.recommendationPrice}>
                    {product.mrp > product.price && (
                      <del>{money(product.mrp)}</del>
                    )}
                    <strong>{money(product.price)}</strong>
                    <span>/ piece</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => addItem(product)}
                    className={styles.recommendationAdd}
                    aria-label={`Add ${minimum} of ${name} to cart`}
                  >
                    Add to cart{" "}
                    <ArrowRight
                      size={13}
                      strokeWidth={1.3}
                      aria-hidden="true"
                    />
                  </button>
                  <span className={styles.recommendationMinimum}>
                    Min. {minimum} pieces
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ShippingPanel() {
  const { formatPrice: money } = useCurrency();
  const { items, deliveryPincode, setDeliveryPincode, deliveryCountry, setDeliveryCountry } = useCart();
  const [touched, setTouched] = useState(false);
  const shipping = useShippingQuote(items, deliveryPincode, { service: "standard", country: deliveryCountry });
  const postalConfig = getPostalCodeConfig(deliveryCountry);
  const countryName = getDeliveryCountry(deliveryCountry)?.name;
  const invalid = touched && !isValidPostalCode(deliveryPincode, deliveryCountry);
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (shipping.validPincode) shipping.refresh();
  }
  return (
    <div id="cart-drawer-shipping" className={styles.expandedPanel}>
      <form onSubmit={check} noValidate>
        <label htmlFor="cart-drawer-country" className={styles.fieldLabel}>
          Delivery country
        </label>
        <select
          id="cart-drawer-country"
          name="delivery-country"
          autoComplete="country"
          className={styles.countrySelect}
          value={deliveryCountry}
          onChange={(event) => {
            setDeliveryCountry(event.target.value);
            setTouched(false);
          }}
        >
          {DELIVERY_COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>{country.name}</option>
          ))}
        </select>
        <label htmlFor="cart-drawer-pincode" className={styles.fieldLabel}>
          {postalConfig.label}{!postalConfig.required && " (optional)"}
        </label>
        <div className={styles.pincodeRow}>
          <input
            id="cart-drawer-pincode"
            type="text"
            inputMode={postalConfig.inputMode}
            autoComplete="postal-code"
            required={postalConfig.required}
            maxLength={postalConfig.maxLength}
            placeholder={postalConfig.placeholder}
            value={deliveryPincode}
            aria-invalid={invalid || undefined}
            aria-describedby="cart-drawer-shipping-status"
            onBlur={() => setTouched(true)}
            onChange={(event) => setDeliveryPincode(normalizePostalCodeInput(event.target.value, deliveryCountry))}
          />
          <button type="submit" disabled={shipping.loading}>
            {shipping.loading
              ? "Checking…"
              : shipping.error
                ? "Retry"
                : "Check"}
          </button>
        </div>
      </form>
      <div
        id="cart-drawer-shipping-status"
        className={styles.shippingStatus}
        role="status"
        aria-live="polite"
      >
        {invalid ? (
          <p className={styles.error}>
            {postalCodeError(deliveryCountry)}
          </p>
        ) : shipping.loading ? (
          <p>Calculating shipping for your cart…</p>
        ) : shipping.error ? (
          <p className={styles.error}>{shipping.error}</p>
        ) : shipping.quote ? (
          <>
            <p className={styles.shippingFee}>
              <span>{shipping.quote.quoteScope === "country" ? "Country-level shipping estimate" : "Shipping estimate"}</span>
              <strong>{money(shipping.quote.amountPaise / 100)}</strong>
            </p>
            {shipping.quote.quoteScope === "country" && (
              <p>This estimate is for {countryName}. Availability and the final fee for your address need confirmation.</p>
            )}
            <p>
              {formatDeliveryEstimate(shipping.quote.estimatedDeliveryDays) ||
                "Delivery estimate unavailable."}
            </p>
            <p className={styles.smallPrint}>
              Preparation and personalisation time is additional.
            </p>
          </>
        ) : (
          <p>
            {postalConfig.required
              ? `Enter your ${postalConfig.label.toLowerCase()} to see the shipping fee and delivery estimate.`
              : "Check shipping for your selected country. A postal code is optional."}
          </p>
        )}
      </div>
    </div>
  );
}

export default function CartDrawer() {
  const { formatPrice: money, currency } = useCurrency();
  const {
    items,
    totalItems,
    totalPrice,
    isCartOpen,
    isCheckoutOpen,
    closeCart,
    orderNote,
    setOrderNote,
    ready,
  } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<"closed" | "opening" | "open" | "closing">(
    "closed",
  );
  const [panel, setPanel] = useState<"note" | "shipping" | null>(null);
  const recommendations = useCartRecommendations(isCartOpen && ready, items);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let frame: number | undefined;
    let openingFrame: number | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    if (isCartOpen && ready) {
      if (!dialog.open) {
        dialog.showModal();
        setPhase("opening");
        closeButtonRef.current?.focus({ preventScroll: true });
      }
      // Paint the offscreen modal before starting its entrance transition.
      frame = requestAnimationFrame(() => {
        openingFrame = requestAnimationFrame(() => setPhase("open"));
      });
    } else if (dialog.open) {
      // Checkout takes over the top layer immediately; avoid overlapping modals.
      if (isCheckoutOpen) {
        dialog.close();
        setPhase("closed");
        setPanel(null);
        return;
      }
      setPhase("closing");
      const delay = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches
        ? 0
        : 180;
      closeTimer = setTimeout(() => {
        dialog.close();
        setPhase("closed");
        setPanel(null);
      }, delay);
    }
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (openingFrame !== undefined) cancelAnimationFrame(openingFrame);
      if (closeTimer !== undefined) clearTimeout(closeTimer);
    };
  }, [isCartOpen, isCheckoutOpen, ready]);

  const shouldLockScroll = ready && (isCartOpen || phase !== "closed");
  useEffect(() => {
    if (!shouldLockScroll) return;
    return lockBodyScroll();
  }, [shouldLockScroll]);

  useEffect(() => {
    // Capture the node: React can clear the ref before an effect cleanup runs.
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="shopping-cart-drawer"
      aria-labelledby="cart-drawer-title"
      className={styles.dialog}
      data-state={phase}
      onCancel={(event) => {
        event.preventDefault();
        closeCart();
      }}
      onClose={() => {
        // A queued close event may belong to the previous open (or StrictMode replay).
        if (dialogRef.current?.open) return;
        setPhase("closed");
        setPanel(null);
        if (isCartOpen) closeCart();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.recommendationHeading}>You may also like</div>
          <div className={styles.cartHeading}>
            <h2 id="cart-drawer-title">
              Cart <span className={styles.cartCount}>({totalItems})</span>
            </h2>
            <div className={styles.headerActions}>
              <CurrencySelector compact />
              <button
                ref={closeButtonRef}
                type="button"
                className={styles.closeButton}
                aria-label="Close cart"
                onClick={closeCart}
              >
                <X size={17} strokeWidth={1.25} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
        <Recommendations {...recommendations} />
        <div className={styles.mainScroll}>
          {!ready ? (
            <p className={styles.cartStatus} role="status">
              Loading your cart…
            </p>
          ) : items.length ? (
            <ul className={styles.cartItems}>
              {items.map((item) => (
                <CartLine key={item.slug} item={item} />
              ))}
            </ul>
          ) : (
            <div className={styles.emptyCart}>
              <ShoppingBag size={32} strokeWidth={1} aria-hidden="true" />
              <p>Your cart is empty.</p>
              <Link
                href="/wedding-cards"
                className={styles.textButton}
                onClick={closeCart}
              >
                Discover wedding cards
              </Link>
            </div>
          )}
          <Recommendations {...recommendations} mobile />
        </div>
        <footer className={styles.footer}>
          {items.length > 0 && (
            <>
              <div className={styles.footerTools}>
                <button
                  type="button"
                  aria-expanded={panel === "note"}
                  aria-controls="cart-drawer-note"
                  onClick={() => setPanel(panel === "note" ? null : "note")}
                >
                  <Pencil size={14} strokeWidth={1.2} aria-hidden="true" /> Note{" "}
                  {orderNote && (
                    <span
                      className={styles.noteDot}
                      aria-label="Order note added"
                    />
                  )}
                  {panel === "note" && <Minus size={13} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  aria-expanded={panel === "shipping"}
                  aria-controls="cart-drawer-shipping"
                  onClick={() =>
                    setPanel(panel === "shipping" ? null : "shipping")
                  }
                >
                  <Truck size={15} strokeWidth={1.2} aria-hidden="true" />{" "}
                  Shipping{" "}
                  {panel === "shipping" && (
                    <Minus size={13} aria-hidden="true" />
                  )}
                </button>
              </div>
              {panel === "note" && (
                <div id="cart-drawer-note" className={styles.expandedPanel}>
                  <label
                    className={styles.fieldLabel}
                    htmlFor="cart-drawer-order-note"
                  >
                    Add a note to your order
                  </label>
                  <textarea
                    id="cart-drawer-order-note"
                    rows={3}
                    maxLength={ORDER_NOTE_MAX_LENGTH}
                    value={orderNote}
                    onChange={(event) => setOrderNote(event.target.value)}
                    placeholder="Anything you’d like our team to know?"
                  />
                  <p className={styles.noteHelp}>
                    Saved for checkout{" "}
                    <span>
                      {orderNote.length}/{ORDER_NOTE_MAX_LENGTH}
                    </span>
                  </p>
                </div>
              )}
              {panel === "shipping" && <ShippingPanel />}
            </>
          )}
          <div className={styles.summary}>
            <div className={styles.subtotal}>
              <span>Subtotal</span>
              <strong>{money(totalPrice)}</strong>
            </div>
            <p className={styles.taxNote}>
              Taxes included. Shipping calculated at checkout.
            </p>
            {currency !== "INR" && (
              <p className={styles.taxNote}>
                Converted prices are estimates. Payment is charged in INR.
              </p>
            )}
            {items.some((item) => !isPotliBagProduct(item)) && (
              <p className={styles.printingNote}>
                Printing charges are additional.
              </p>
            )}
            <div className={styles.footerActions}>
              {items.length > 0 ? (
                <CheckoutButton className={styles.checkout}>
                  Checkout
                </CheckoutButton>
              ) : (
                <button type="button" disabled className={styles.checkout}>
                  Checkout
                </button>
              )}
              <Link
                href="/cart"
                onClick={closeCart}
                className={styles.viewCart}
              >
                View cart
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
