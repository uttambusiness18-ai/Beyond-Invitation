import "server-only";

import { isIP } from "node:net";
import { searchProducts, type CatalogProduct } from "@/lib/products";
import { catalogPlainText } from "@/lib/chatbot/catalog-format";
import { BASE_CURRENCY } from "@/lib/currency";
import { getPublicProductImageUrls } from "@/lib/seo-images";
import { siteUrl } from "@/lib/site-config";

export type EnquiryCatalogueProduct = {
  productCode: string;
  name: string;
  slug: string;
  description: string;
  url: string;
  imageUrl: string | null;
  price: number | null;
  currency: string;
  hasPrice: boolean;
  minOrderQty: number | null;
  orderMultiple: number | null;
};

function conciseDescription(description: string): string {
  const characters = Array.from(catalogPlainText(description));
  return characters.length <= 240
    ? characters.join("")
    : `${characters.slice(0, 239).join("").trimEnd()}…`;
}

function verifiedQuantity(value: number | null): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : null;
}

function firstPublicPhoto(images: string[]): string | null {
  // Keep the storefront's photo order and media exclusions. Never expose a
  // signed/private download URL or credentials accidentally stored as a photo.
  return (
    getPublicProductImageUrls(images).find((image) => {
      const url = new URL(image);
      const host = url.hostname.toLowerCase().replace(/\.$/, "");
      // Catalogue photos use public domain names. IP literals and local hosts
      // cannot establish a public photo and must not be handed to an assistant.
      if (
        isIP(host.replace(/^\[|\]$/g, "")) ||
        !host.includes(".") ||
        /(?:^|\.)(?:localhost|local|internal|lan|home|invalid)$/.test(host)
      ) return false;
      const path = decodeURIComponent(url.pathname).toLowerCase();
      if (
        /\/storage\/v1\/(?:object|render\/image)\/(?:sign|authenticated)\//.test(
          path,
        )
      )
        return false;
      if (/\/(?:private|private-files)\//.test(path)) return false;
      return !Array.from(url.searchParams.keys()).some((key) =>
        /token|signature|credential|secret|password|api[-_]?key|access[-_]?key|key-pair-id|authorization|^(?:sig|key|auth|policy)$/i.test(
          key,
        ),
      );
    }) ?? null
  );
}

function publicProduct(product: CatalogProduct): EnquiryCatalogueProduct {
  // Match ProductPrice/checkout: zero, negative and non-finite prices mean
  // "Price on request". Never fall back to MRP or any other price field.
  const hasPrice = Number.isFinite(product.price) && product.price > 0;
  return {
    productCode: product.itemCode,
    name: product.name,
    slug: product.slug,
    description: conciseDescription(product.description),
    url: siteUrl(`/products/${encodeURIComponent(product.slug)}`),
    imageUrl: firstPublicPhoto(product.images),
    price: hasPrice ? product.price : null,
    currency: BASE_CURRENCY,
    hasPrice,
    minOrderQty: verifiedQuantity(product.minOrderQty),
    orderMultiple: verifiedQuantity(product.orderMultiple),
  };
}

export async function searchEnquiryCatalogue(
  query: string,
  limit: number,
): Promise<EnquiryCatalogueProduct[]> {
  // The shared reader owns visibility, cached public data and visitor pricing.
  // Search text stays in its in-memory matcher; it is never interpolated into SQL.
  const products = await searchProducts(query);
  const code = query.trim().toLowerCase();
  // Stable sort preserves the website's relevance order within each group.
  // Apply this only here so the existing website search contract stays intact.
  return [...products]
    .sort(
      (a, b) =>
        Number(b.itemCode.trim().toLowerCase() === code) -
        Number(a.itemCode.trim().toLowerCase() === code),
    )
    .slice(0, limit)
    .map(publicProduct);
}
