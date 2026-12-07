"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CookiesConsent from "./CookiesConsent";
import { CartProvider, useCart } from "./CartProvider";
import { WishlistProvider } from "./WishlistProvider";
import { AuthProvider } from "./AuthProvider";
import GoogleTracking from "./GoogleTracking";
import { CurrencyProvider } from "./CurrencyProvider";
import EnquiryChatLoader from "./enquiry-chat/EnquiryChatLoader";
import WelcomeEnquiry from "./contact/WelcomeEnquiry";
import ShoppingActivityTracker from "./ShoppingActivityTracker";

const CartDrawer = dynamic(() => import("./cart/CartDrawer"), {
  ssr: false,
  loading: () => (
    <span role="status" className="sr-only">
      Opening cart
    </span>
  ),
});

const CheckoutModal = dynamic(() => import("./checkout/CheckoutModal"), {
  ssr: false,
  loading: () => (
    <span role="status" className="sr-only">
      Opening checkout
    </span>
  ),
});

function StorefrontCart() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const { isCartOpen, closeCart, isCheckoutOpen, closeCheckout } = useCart();
  const [hasOpened, setHasOpened] = useState(false);

  useEffect(() => {
    if (isCartOpen) setHasOpened(true);
  }, [isCartOpen]);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      closeCart();
      if (pathname !== "/checkout") closeCheckout();
    }
  }, [pathname, closeCart, closeCheckout]);

  // Load on first use, then retain the dialog for its closing animation.
  return (
    <>
      {(isCartOpen || hasOpened) && <CartDrawer />}
      {isCheckoutOpen && <CheckoutModal />}
    </>
  );
}

export default function StorefrontShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The root shell persists during navigation; a new page load opens the form again.
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(true);
  if (pathname === "/admin" || pathname?.startsWith("/admin/"))
    return <>{children}</>;
  return (
    <CurrencyProvider>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <GoogleTracking />
            <ShoppingActivityTracker />
            <Navbar />
            <main>{children}</main>
            <Footer />
            <WelcomeEnquiry
              isOpen={isEnquiryOpen}
              onOpenChange={setIsEnquiryOpen}
            />
            {!isEnquiryOpen && <CookiesConsent />}
            <StorefrontCart />
            <EnquiryChatLoader />
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </CurrencyProvider>
  );
}
