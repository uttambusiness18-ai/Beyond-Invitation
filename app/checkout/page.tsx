"use client";

import { useEffect } from "react";
import { useCart } from "@/components/CartProvider";
import CartPage from "@/app/cart/page";

/** Saved checkout links open the same popup, with the cart underneath. */
export default function CheckoutPage() {
  const { ready, openCheckout } = useCart();
  useEffect(() => {
    if (ready) openCheckout();
  }, [ready, openCheckout]);

  return <CartPage />;
}
