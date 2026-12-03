export type BrowserProduct = {
  slug: string;
  designNo: string;
  printName?: string;
  name: string;
  price: number;
  mrp: number;
  image: string;
  /** Concise description prepared on the server from existing catalogue content. */
  imageAlt?: string;
  imageCount: number;
  subject: string;
  itemCategory: string;
  itemGroup: string;
  hasPrice: boolean;
  minOrderQty: number | null;
  updatedAt: string;
};

export const PRICE_BUCKETS = [
  { value: "under-25", label: "Under ₹25" },
  { value: "25-50", label: "₹25 – ₹50" },
  { value: "50-100", label: "₹50 – ₹100" },
  { value: "above-100", label: "Above ₹100" },
  { value: "on-request", label: "Price on request" },
] as const;
export const WEDDING_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;
const WEDDING_BOX_SORTS = [
  { value: "recommended", label: "Recommended" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
] as const;
export type WeddingSort = (typeof WEDDING_BOX_SORTS)[number]["value"];
export type PriceBucket = (typeof PRICE_BUCKETS)[number]["value"];

/** Facet values remain INR bands even when their labels use another currency. */
export function formatWeddingPriceBucket(
  value: PriceBucket,
  formatPrice: (amount: number, options?: Intl.NumberFormatOptions) => string,
) {
  const money = (amount: number) => formatPrice(amount, { minimumFractionDigits: 0 });
  switch (value) {
    case "under-25": return `Under ${money(25)}`;
    case "25-50": return `${money(25)} – ${money(50)}`;
    case "50-100": return `${money(50)} – ${money(100)}`;
    case "above-100": return `Above ${money(100)}`;
    case "on-request": return "Price on request";
  }
}

export type WeddingFilters = {
  type: "all" | WeddingCardType;
  price: "any" | PriceBucket;
  sort: WeddingSort;
};

export const DEFAULT_WEDDING_FILTERS: WeddingFilters = {
  type: "all",
  price: "any",
  sort: "newest",
};
const DEFAULT_WEDDING_BOX_FILTERS: WeddingFilters = {
  ...DEFAULT_WEDDING_FILTERS,
  sort: "recommended",
};

export function weddingSortOptions(collectionType?: WeddingCollectionType) {
  return collectionType === "boxes" ? WEDDING_BOX_SORTS : WEDDING_SORTS;
}

export function weddingDefaultFilters(collectionType?: WeddingCollectionType) {
  return collectionType === "boxes"
    ? DEFAULT_WEDDING_BOX_FILTERS
    : DEFAULT_WEDDING_FILTERS;
}
export const CARD_TYPES = [
  {
    value: "hindu",
    label: "Hindu Wedding Card",
    itemCategory: "Hindu Wedding Card",
    href: "/collections/wedding-card-hindu",
  },
  {
    value: "muslim",
    label: "Muslim Wedding Card",
    itemCategory: "Wedding Card",
    href: "/collections/wedding-card-muslim",
  },
  {
    value: "christian",
    label: "Christian Wedding Card",
    itemCategory: "Wedding Card",
    href: "/collections/wedding-card-christian",
  },
] as const;
export const WEDDING_CARD_CATEGORIES = [
  {
    value: "hindu",
    label: "Hindu Wedding Card",
    subjects: ["hindu wedding card", "common"],
    requiresPrice: true,
  },
  {
    value: "muslim",
    label: "Muslim Wedding Card",
    subjects: ["muslim wedding card", "common"],
    requiresPrice: false,
  },
  {
    value: "christian",
    label: "Christian Wedding Card",
    subjects: ["christian wedding card", "common"],
    requiresPrice: false,
  },
  {
    value: "bengali",
    label: "Bengali Wedding Card",
    subjects: ["bengali"],
    requiresPrice: false,
  },
] as const;
export type WeddingCardType = (typeof WEDDING_CARD_CATEGORIES)[number]["value"];
export type WeddingCollectionType = WeddingCardType | "boxes";
export type WeddingProductPage = {
  pageNumber?: number;
  products: BrowserProduct[];
  nextOffset: number | null;
  total: number;
  facets: ReturnType<typeof facetCounts>;
};
export type WeddingSearchParams = Record<string, string | string[] | undefined>;
const hasPrice = (price: number) => Number.isFinite(price) && price > 0;

export function priceBucketFor(price: number): PriceBucket {
  if (!hasPrice(price)) return "on-request";
  if (price < 25) return "under-25";
  if (price < 50) return "25-50";
  if (price <= 100) return "50-100";
  return "above-100";
}

export function parseWeddingFilters(
  params: Pick<URLSearchParams, "get">,
  collectionType?: WeddingCollectionType,
): WeddingFilters {
  const type = params.get("type");
  const price = params.get("price");
  const sort = params.get("sort");
  return {
    type: WEDDING_CARD_CATEGORIES.some((item) => item.value === type)
      ? (type as WeddingFilters["type"])
      : "all",
    price: PRICE_BUCKETS.some((item) => item.value === price)
      ? (price as PriceBucket)
      : "any",
    sort: weddingSortOptions(collectionType).some((item) => item.value === sort)
      ? (sort as WeddingSort)
      : weddingDefaultFilters(collectionType).sort,
  };
}

export function serializeWeddingFilters(
  filters: WeddingFilters,
  collectionType?: WeddingCollectionType,
) {
  const params = new URLSearchParams();
  if (filters.type !== "all") params.set("type", filters.type);
  if (filters.price !== "any") params.set("price", filters.price);
  if (filters.sort !== weddingDefaultFilters(collectionType).sort)
    params.set("sort", filters.sort);
  return params.toString();
}

export function normalizeWeddingCollectionFilters(
  filters: WeddingFilters,
  collectionType?: WeddingCollectionType,
): WeddingFilters {
  return {
    ...filters,
    sort: weddingSortOptions(collectionType).some(
      (item) => item.value === filters.sort,
    )
      ? filters.sort
      : weddingDefaultFilters(collectionType).sort,
    type: collectionType ? "all" : filters.type,
    price:
      (collectionType ?? filters.type) === "hindu" &&
      filters.price === "on-request"
        ? "any"
        : filters.price,
  };
}

export function weddingFiltersFromSearchParams(
  params: WeddingSearchParams,
  collectionType?: WeddingCollectionType,
): WeddingFilters {
  const filters = parseWeddingFilters(
    {
      get(key) {
        const value = params[key];
        return (Array.isArray(value) ? value[0] : value) ?? null;
      },
    },
    collectionType,
  );
  return normalizeWeddingCollectionFilters(filters, collectionType);
}

export function matchesWeddingCardCategory(
  product: Pick<BrowserProduct, "subject" | "price">,
  type: WeddingCardType,
) {
  const category = WEDDING_CARD_CATEGORIES.find((item) => item.value === type)!;
  return (
    (category.subjects as readonly string[]).includes(
      product.subject.trim().toLowerCase(),
    ) &&
    (!category.requiresPrice || hasPrice(product.price))
  );
}

export function applyWeddingFilters(
  products: BrowserProduct[],
  filters: WeddingFilters,
) {
  return products.filter((product) => {
    return (
      (filters.type === "all" ||
        matchesWeddingCardCategory(product, filters.type)) &&
      (filters.price === "any" ||
        priceBucketFor(product.price) === filters.price)
    );
  });
}

export function sortWeddingProducts(
  products: BrowserProduct[],
  sort: WeddingSort,
) {
  const result = [...products];
  if (sort === "recommended") return result;
  return result.sort((a, b) => {
    if (sort === "newest")
      return (
        (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) ||
        a.slug.localeCompare(b.slug, "en")
      );
    const priceDifference =
      Number(hasPrice(b.price)) - Number(hasPrice(a.price));
    if (priceDifference) return priceDifference;
    if (!hasPrice(a.price)) return 0;
    return sort === "price-desc" ? b.price - a.price : a.price - b.price;
  });
}

export function facetCounts(products: BrowserProduct[]) {
  const types = WEDDING_CARD_CATEGORIES.map((item) => ({
    value: item.value,
    label: item.label,
    count: products.filter((product) =>
      matchesWeddingCardCategory(product, item.value),
    ).length,
  }));
  const prices = PRICE_BUCKETS.map((item) => ({
    ...item,
    count: products.filter(
      (product) => priceBucketFor(product.price) === item.value,
    ).length,
  })).filter((item) => item.count > 0);
  return {
    categoryTotal: products.length,
    total: products.length,
    types,
    prices,
    showPrice: prices.length >= 2,
  };
}

export const WEDDING_FAQS = [
  {
    question: "Where can I buy wedding cards in Kolkata?",
    answer:
      "Visit Beyond Invitation at our Kolkata showroom to see wedding card samples and compare printing and finishes. You can also browse the collection online and send us an enquiry.",
  },
  {
    question: "Are wedding cards available for delivery outside Kolkata?",
    answer:
      "Yes. We deliver across India, with timelines depending on your location, printing requirements and order.",
  },
  {
    question: "What types of wedding cards are available?",
    answer:
      "Our range includes Hindu, Muslim and Christian wedding invitations, with traditional and contemporary designs. Speak with our team about printed text and finishes for your celebration.",
  },
] as const;

export const WEDDING_BOX_FAQS = [
  {
    question: "Can I personalise a wedding box?",
    answer:
      "Speak with our team about colours, artwork, names, inserts and finishing details for your chosen design.",
  },
  {
    question: "What is the minimum order quantity?",
    answer:
      "The minimum quantity is shown on each design. Contact us with the box you like and the quantity you need for help with your order.",
  },
  {
    question: "How can I check pricing and delivery timelines?",
    answer:
      "Browse the prices shown in the collection, or enquire about a design marked Price on request. Share your quantity, personalisation needs and delivery location with our team to confirm the details.",
  },
] as const;
