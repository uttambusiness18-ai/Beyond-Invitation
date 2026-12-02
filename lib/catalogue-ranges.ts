export const CATALOGUE_RANGES = [
  {
    id: "under-25",
    title: "Under ₹25",
    price: "Under ₹25",
    min: 0,
    max: 25,
  },
  {
    id: "25-50",
    title: "₹25 – ₹50",
    price: "₹25 to under ₹50",
    min: 25,
    max: 50,
  },
  {
    id: "50-100",
    title: "₹50 – ₹100",
    price: "₹50 to under ₹100",
    min: 50,
    max: 100,
  },
  {
    id: "100-200",
    title: "₹100 – ₹200",
    price: "₹100 to under ₹200",
    min: 100,
    max: 200,
  },
  {
    id: "from-200",
    title: "From ₹200",
    price: "₹200 and above",
    min: 200,
    max: null,
  },
] as const;

export type CatalogueRange = (typeof CATALOGUE_RANGES)[number];
export type CatalogueRangeId = CatalogueRange["id"];
export type CatalogueRangePreview = {
  rangeId: CatalogueRangeId;
  image: { src: string; alt: string; slug: string } | null;
};

export function getCatalogueRange(id: string | null) {
  return CATALOGUE_RANGES.find((range) => range.id === id);
}

/** Every positive selling price belongs to exactly one band. */
export function isInCatalogueRange(price: number, range: CatalogueRange) {
  return Number.isFinite(price) && price > 0 && price >= range.min &&
    (range.max === null || price < range.max);
}
