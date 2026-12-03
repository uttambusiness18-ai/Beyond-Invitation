"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CartItem, CartProduct } from "@/components/CartProvider";
import { getProductCardImages } from "@/lib/product-card-media";

type Recommendation = CartProduct & { stockStatus?: string };
type Status = "idle" | "loading" | "ready" | "error";

function isRecommendation(value: unknown): value is Recommendation {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<Recommendation>;
  return typeof product.slug === "string" && Boolean(product.slug.trim()) &&
    typeof product.name === "string" && Boolean(product.name.trim()) &&
    typeof product.price === "number" && Number.isFinite(product.price) && product.price > 0 &&
    Array.isArray(product.images) && product.images.every((image) => typeof image === "string") &&
    getProductCardImages(product.images).length > 0 &&
    !/^(out[ _-]of[ _-]stock|sold[ _-]out|unavailable)$/i.test(product.stockStatus?.trim() ?? "");
}

export function useCartRecommendations(open: boolean, items: CartItem[]) {
  const [products, setProducts] = useState<Recommendation[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setStatus("loading");
    void (async () => {
      try {
        const response = await fetch("/api/catalog/products?pricedOnly=true", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Catalogue unavailable");
        const result: unknown = await response.json();
        if (!result || typeof result !== "object" || !Array.isArray((result as { products?: unknown }).products)) {
          throw new Error("Invalid catalogue response");
        }
        const candidates = (result as { products: unknown[] }).products.filter(isRecommendation);
        if (controller.signal.aborted) return;
        setProducts(candidates);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    })();
    return () => controller.abort();
  }, [open, attempt]);

  const recommendations = useMemo(() => {
    const excluded = new Set(items.map((item) => item.slug));
    const seen = new Set<string>();
    return products.filter((product) => {
      if (excluded.has(product.slug) || seen.has(product.slug)) return false;
      seen.add(product.slug);
      return true;
    }).slice(0, 4);
  }, [products, items]);

  return { recommendations, status, retry };
}
