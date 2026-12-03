"use client";

import type { ReactNode } from "react";
import { useCart } from "@/components/CartProvider";

export default function CheckoutButton({
  children,
  className,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { openCheckout, isCheckoutOpen } = useCart();
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      aria-haspopup="dialog"
      aria-controls="checkout-modal"
      aria-expanded={isCheckoutOpen}
      onClick={openCheckout}
    >
      {children}
    </button>
  );
}
