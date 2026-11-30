"use client";

import { useEffect } from "react";
import type { GoogleCustomerReviewsOptIn } from "@/lib/google-customer-reviews";

type GoogleApi = {
  load: (module: "surveyoptin", callback: () => void) => void;
  surveyoptin?: { render: (options: GoogleCustomerReviewsOptIn) => void };
};
type ReviewsWindow = Window & {
  gapi?: GoogleApi;
  beyondGoogleCustomerReviewsReady?: () => void;
};
type PageState = {
  loading: Promise<GoogleApi> | null;
  renderedOrders: Set<string>;
};

// Keep deduplication in this document only. A new page view can offer the survey
// again; no customer details or opt-in choices are saved in browser storage.
const pages = new WeakMap<Window, PageState>();

function pageState(): PageState {
  let state = pages.get(window);
  if (!state) {
    state = { loading: null, renderedOrders: new Set() };
    pages.set(window, state);
  }
  return state;
}

function loadPlatform(state: PageState): Promise<GoogleApi> {
  const browser = window as ReviewsWindow;
  if (browser.gapi?.load) return Promise.resolve(browser.gapi);
  if (state.loading) return state.loading;

  const script = document.createElement("script");
  script.id = "beyond-google-customer-reviews";
  script.async = true;
  script.defer = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://apis.google.com/js/platform.js?onload=beyondGoogleCustomerReviewsReady";

  const loading = new Promise<GoogleApi>((resolve, reject) => {
    const finish = () => {
      window.clearTimeout(timeout);
      script.onerror = null;
      if (browser.beyondGoogleCustomerReviewsReady === ready) {
        delete browser.beyondGoogleCustomerReviewsReady;
      }
    };
    const fail = () => {
      finish();
      script.remove();
      reject(new Error("Google Customer Reviews is unavailable."));
    };
    const ready = () => {
      if (!browser.gapi?.load) {
        fail();
        return;
      }
      finish();
      resolve(browser.gapi);
    };
    const timeout = window.setTimeout(fail, 15000);
    // Google's callback must exist before its asynchronous platform loader runs.
    browser.beyondGoogleCustomerReviewsReady = ready;
    script.onerror = fail;
    document.body.appendChild(script);
  });
  state.loading = loading;
  void loading.catch(() => {
    if (state.loading === loading) state.loading = null;
  });
  return loading;
}

/** Receives only the server-authorized payload for a confirmed live order. */
export default function GoogleCustomerReviews({ optIn }: { optIn: GoogleCustomerReviewsOptIn | null }) {
  useEffect(() => {
    if (!optIn) return;
    const state = pageState();
    const key = `${optIn.merchant_id}:${optIn.order_id}`;
    if (state.renderedOrders.has(key)) return;
    let active = true;

    void loadPlatform(state).then((api) => {
      if (!active || state.renderedOrders.has(key)) return;
      api.load("surveyoptin", () => {
        if (!active || state.renderedOrders.has(key) || !api.surveyoptin) return;
        // Mark before calling Google: repeated callbacks and React remounts
        // cannot open a second dialog, even if the provider throws afterwards.
        state.renderedOrders.add(key);
        try {
          api.surveyoptin.render(optIn);
        } catch { /* A blocked survey must not interrupt the order receipt. */ }
      });
    }).catch(() => { /* Checkout remains usable if Google cannot load. */ });

    return () => { active = false; };
  }, [optIn]);

  return null;
}
