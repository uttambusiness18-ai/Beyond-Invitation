"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { lockBodyScroll } from "@/lib/body-scroll-lock";
import CheckoutContent from "./CheckoutContent";
import styles from "./CheckoutModal.module.css";

function canReceiveFocus(element: HTMLElement | null): element is HTMLElement {
  return Boolean(element?.isConnected && element.getClientRects().length &&
    element.matches("button, input, select, textarea, a[href], [tabindex]") &&
    !element.closest("[hidden], [inert]") &&
    !("disabled" in element && element.disabled));
}

export default function CheckoutModal() {
  const { isCheckoutOpen, closeCheckout, openCart } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const initialFocus = useRef<HTMLElement | null>(null);
  const gatewayFocus = useRef<HTMLElement | null>(null);
  const capturedFocus = useRef(false);
  const mounted = useRef(true);
  const requestedOpen = useRef(isCheckoutOpen);
  const busyRef = useRef(false);
  const gatewayRef = useRef(false);
  const completed = useRef(false);
  const closing = useRef(false);
  const releaseScrollLock = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [gatewayActive, setGatewayActive] = useState(false);
  requestedOpen.current = isCheckoutOpen;

  const releaseScroll = useCallback(() => {
    releaseScrollLock.current?.();
    releaseScrollLock.current = null;
  }, []);

  const acquireScroll = useCallback(() => {
    if (!releaseScrollLock.current) releaseScrollLock.current = lockBodyScroll();
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!isCheckoutOpen || gatewayActive || gatewayRef.current || completed.current) return;
    acquireScroll();
    return releaseScroll;
  }, [isCheckoutOpen, gatewayActive, acquireScroll, releaseScroll]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isCheckoutOpen || gatewayActive || completed.current || closing.current) return;
    if (!capturedFocus.current) {
      initialFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      capturedFocus.current = true;
    }
    if (!dialog.open) {
      dialog.showModal();
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [isCheckoutOpen, gatewayActive]);

  useEffect(() => {
    // React may detach the ref before StrictMode/unmount cleanup runs.
    const dialog = dialogRef.current;
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  const handleBusyChange = useCallback((next: boolean) => {
    // Payment start can happen before React commits its loading state.
    busyRef.current = next;
    if (mounted.current) setBusy(next);
  }, []);

  const handleGatewayOpen = useCallback(() => {
    const dialog = dialogRef.current;
    if (!mounted.current || completed.current || !requestedOpen.current) return;
    const focused = document.activeElement;
    gatewayFocus.current = focused instanceof HTMLElement && dialog?.contains(focused) ? focused : null;
    // Set the guard before close(): the close event is queued by the browser.
    gatewayRef.current = true;
    setGatewayActive(true);
    // This MUST finish before Razorpay.open(): a native modal makes its iframe inert.
    if (dialog?.open) dialog.close();
    // Razorpay owns the scroll lock while open; do not let it snapshot our hidden
    // overflow and restore that stale value after checkout has been unmounted.
    releaseScroll();
  }, [releaseScroll]);

  const handleGatewayClose = useCallback(() => {
    if (!mounted.current || completed.current || closing.current || !requestedOpen.current) return;
    gatewayRef.current = false;
    setGatewayActive(false);
    acquireScroll();
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const focusTarget = canReceiveFocus(gatewayFocus.current) ? gatewayFocus.current : titleRef.current;
    focusTarget?.focus({ preventScroll: true });
  }, [acquireScroll]);

  const handleComplete = useCallback(() => {
    // Completion navigates to a result page; neither reopen nor restore old focus.
    completed.current = true;
    closing.current = true;
    gatewayRef.current = false;
    busyRef.current = false;
    if (dialogRef.current?.open) dialogRef.current.close();
    closeCheckout();
  }, [closeCheckout]);

  const dismiss = useCallback(() => {
    if (busyRef.current || gatewayRef.current || completed.current) return;
    closing.current = true;
    dialogRef.current?.close();
    // Native focus restoration can target the checkout button inside the now-hidden
    // cart. Prefer the original visible trigger, then a visible storefront cart button.
    const target = canReceiveFocus(initialFocus.current)
      ? initialFocus.current
      : Array.from(document.querySelectorAll<HTMLElement>('[aria-controls="shopping-cart-drawer"]')).find(canReceiveFocus);
    target?.focus({ preventScroll: true });
    closeCheckout();
  }, [closeCheckout]);

  const backToCart = useCallback(() => {
    if (busyRef.current || gatewayRef.current || completed.current) return;
    closing.current = true;
    // Release the top layer synchronously before the cart opens its own dialog.
    dialogRef.current?.close();
    openCart();
  }, [openCart]);

  return (
    <>
      <dialog
        ref={dialogRef}
        id="checkout-modal"
        aria-labelledby="checkout-modal-title"
        className={styles.dialog}
        onCancel={(event) => { event.preventDefault(); dismiss(); }}
        onClick={(event) => { if (event.target === event.currentTarget) dismiss(); }}
        onClose={() => {
          // Ignore stale events from StrictMode or a payment handoff already resumed.
          if (dialogRef.current?.open || gatewayRef.current || completed.current || closing.current) return;
          if (busyRef.current && requestedOpen.current) {
            dialogRef.current?.showModal();
            titleRef.current?.focus({ preventScroll: true });
            return;
          }
          closeCheckout();
        }}
      >
        <div className={styles.surface}>
          <header className={styles.header}>
            <h2 id="checkout-modal-title" ref={titleRef} tabIndex={-1}>Checkout</h2>
            <div className={styles.headerActions}>
              <button type="button" className={styles.backButton} onClick={backToCart} disabled={busy}>
                <ArrowLeft size={15} strokeWidth={1.3} aria-hidden="true" /> Back to cart
              </button>
              <button type="button" className={styles.closeButton} aria-label="Close checkout" onClick={dismiss} disabled={busy}>
                <X size={18} strokeWidth={1.3} aria-hidden="true" />
              </button>
            </div>
          </header>
          {busy && !gatewayActive && <p className={styles.busyStatus} role="status">Processing your checkout…</p>}
          <div className={styles.body}>
            <CheckoutContent
              onBackToCart={backToCart}
              onBusyChange={handleBusyChange}
              onGatewayOpen={handleGatewayOpen}
              onGatewayClose={handleGatewayClose}
              onComplete={handleComplete}
            />
          </div>
        </div>
      </dialog>
      {gatewayActive && <div className={styles.paymentBackdrop}>
        <div className={styles.paymentStatus} role="status" aria-live="polite">
          <span className={styles.spinner} aria-hidden="true" />
          <p>Complete your payment in the payment window.</p>
          <span>Your checkout details are kept here.</span>
        </div>
      </div>}
    </>
  );
}
