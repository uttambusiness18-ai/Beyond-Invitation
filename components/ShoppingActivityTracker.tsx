"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useCart } from "@/components/CartProvider";
import { useWishlist } from "@/components/WishlistProvider";
import {
  COOKIE_CONSENT_EVENT,
  getCookieConsent,
  hasMarketingConsent,
} from "@/lib/cookie-consent";
import {
  clearShoppingActivityCookie,
  createShoppingActivityReporter,
} from "@/lib/shopping-activity-client";
import { subscribeShoppingContactSaved } from "@/lib/shopping-activity-events";

export default function ShoppingActivityTracker() {
  const { user, ready: authReady } = useAuth();
  const { items, ready: cartReady } = useCart();
  const { slugs, ready: wishlistReady, syncing } = useWishlist();
  const [consent, setConsent] = useState(false);
  const reporter = useRef<ReturnType<
    typeof createShoppingActivityReporter
  > | null>(null);
  const owner = user?.id ?? "guest";
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const contactRefresh = useRef(false);
  const snapshot = useMemo(
    () => ({
      cart: items.map(({ slug, quantity }) => ({ slug, quantity })),
      wishlist: slugs,
    }),
    [items, slugs],
  );
  const current = useRef({ snapshot, ready: false });
  current.current = {
    snapshot,
    ready: consent && authReady && cartReady && wishlistReady && !syncing,
  };

  useEffect(() => {
    const contactSaved = () => {
      contactRefresh.current = true;
      if (!hasMarketingConsent() || !current.current.ready || !reporter.current) return;
      reporter.current.observe(current.current.snapshot, { force: true });
      contactRefresh.current = false;
    };
    return subscribeShoppingContactSaved(contactSaved);
  }, []);

  useEffect(() => {
    let cleared = false;
    const refreshConsent = () => {
      const accepted = hasMarketingConsent();
      if (!accepted) {
        reporter.current?.dispose();
        reporter.current = null;
        if (!cleared && getCookieConsent() === "declined") {
          cleared = true;
          clearShoppingActivityCookie();
        }
      } else cleared = false;
      setConsent(accepted);
    };
    refreshConsent();
    window.addEventListener(COOKIE_CONSENT_EVENT, refreshConsent);
    window.addEventListener("storage", refreshConsent);
    window.addEventListener("focus", refreshConsent);
    return () => {
      window.removeEventListener(COOKIE_CONSENT_EVENT, refreshConsent);
      window.removeEventListener("storage", refreshConsent);
      window.removeEventListener("focus", refreshConsent);
    };
  }, []);

  useEffect(() => {
    if (!consent || !authReady) return;
    const active = createShoppingActivityReporter(
      owner,
      () => hasMarketingConsent() && currentOwner.current === owner,
    );
    reporter.current = active;
    const flush = () => active.flush();
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("focus", flush);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active.dispose();
      if (reporter.current === active) reporter.current = null;
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("focus", flush);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [consent, authReady, owner]);

  useEffect(() => {
    // Wait for authenticated wishlist writes to settle; failed optimistic changes
    // roll back before they can appear as recorded shopping activity.
    if (consent && authReady && cartReady && wishlistReady && !syncing) {
      if (reporter.current) {
        reporter.current.observe(snapshot, { force: contactRefresh.current });
        contactRefresh.current = false;
      }
    }
  }, [snapshot, consent, authReady, owner, cartReady, wishlistReady, syncing]);

  return null;
}
