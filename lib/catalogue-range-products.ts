import "server-only";

import { cache } from "react";
import { fetchWeddingCardProductsBase } from "@/lib/catalog";
import {
  COLLECTION_PAGE_SIZE,
  type CatalogBrowsePage,
} from "@/lib/catalog-browse-options";
import {
  CATALOGUE_RANGES,
  getCatalogueRange,
  isInCatalogueRange,
  type CatalogueRangeId,
  type CatalogueRangePreview,
} from "@/lib/catalogue-ranges";
import { getProductCardImages } from "@/lib/product-card-media";
import { formatProductName } from "@/lib/product-name";
import { applyResellerPricingToProducts } from "@/lib/reseller";
import { WEDDING_CARD_CATEGORIES } from "@/lib/wedding-cards";

const cardCategories = new Set([
  "wedding cards",
  "wedding card",
  "hindu wedding card",
]);
const cardSubjects = new Set<string>([
  ...WEDDING_CARD_CATEGORIES.flatMap((category) => [...category.subjects]),
  "invitation",
]);

// Front-cover photos from the live product galleries. A preference is used only
// while the product's current selling price still belongs to its pictured band.
const preferredPhotos: Record<
  CatalogueRangeId,
  { slug: string; index: number }
> = {
  "under-25": { slug: "313075", index: 1 },
  "25-50": { slug: "313082", index: 1 },
  "50-100": { slug: "3565", index: 1 },
  "100-200": { slug: "ac-573-aakarshak", index: 1 },
  "from-200": { slug: "ac-589-aakarshak", index: 1 },
};

// React cache shares this read only within the request. Visitor selling prices
// must stay outside the shared catalogue cache, including for tile selection.
const readPricedCards = cache(async () => {
  const products = await fetchWeddingCardProductsBase();
  const cards = products.filter((product) => {
    const category = product.itemCategory?.trim().toLowerCase();
    return category
      ? cardCategories.has(category)
      : cardSubjects.has(product.subject.trim().toLowerCase());
  });
  return applyResellerPricingToProducts(cards);
});

export async function fetchCatalogueRangePreviews(): Promise<
  CatalogueRangePreview[]
> {
  const products = await readPricedCards();
  return CATALOGUE_RANGES.map((range) => {
    const matches = products.filter(
      (item) =>
        isInCatalogueRange(item.price, range) &&
        getProductCardImages(item.images).length > 0,
    );
    const preferred = preferredPhotos[range.id];
    const product =
      matches.find((item) => item.slug === preferred.slug) ?? matches[0];
    const images = product ? getProductCardImages(product.images) : [];
    const image =
      product?.slug === preferred.slug
        ? images[preferred.index] || images[0]
        : images[0];
    return {
      rangeId: range.id,
      image: product
        ? {
            src: image,
            alt: formatProductName(product.name, product.printName),
            slug: product.slug,
          }
        : null,
    };
  });
}

export async function fetchCatalogueRangePage(
  rangeId: CatalogueRangeId,
  offset = 0,
): Promise<CatalogBrowsePage> {
  const range = getCatalogueRange(rangeId);
  if (
    !range ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > 2147483647 - COLLECTION_PAGE_SIZE
  ) {
    throw new Error("Provide a valid catalogue range and offset.");
  }

  const products = await readPricedCards();
  const matches = products.filter((product) =>
    isInCatalogueRange(product.price, range),
  );
  const end = offset + COLLECTION_PAGE_SIZE;

  return {
    products: matches.slice(offset, end).map((product) => {
      const images = getProductCardImages(product.images);
      return {
        ...product,
        imageCount: images.length,
        images: images.slice(0, 1),
        videos: [],
        description: "",
        dimensions: undefined,
      };
    }),
    total: matches.length,
    nextOffset: end < matches.length ? end : null,
  };
}
