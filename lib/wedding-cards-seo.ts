import type { Metadata } from "next";
import { getSiteUrl, SITE_NAME, siteUrl } from "@/lib/site-config";
import { COLLECTION_PAGE_SIZE } from "@/lib/catalog-browse-options";
import { parsePageNumber } from "@/lib/pagination";
import {
  serializeWeddingFilters,
  weddingFiltersFromSearchParams,
  type WeddingSearchParams,
} from "@/lib/wedding-cards";

export const WEDDING_CARDS_PATH = "/wedding-cards";
export const WEDDING_CARDS_TITLE = "Wedding Invitation Cards Online | Beyond Invitation";
export const WEDDING_CARDS_DESCRIPTION =
  "Explore Bengali, Hindu, Muslim, Christian and designer wedding invitation cards at Beyond Invitation. Browse designs with delivery across India.";

// Verified existing collection photo. Keep sharing stable when catalogue order
// changes; replace only when a real branded collection asset is supplied.
export const WEDDING_CARDS_SOCIAL_IMAGE = {
  url: "https://ldjcivtrbmxmkemjqqdi.supabase.co/storage/v1/object/public/item_images/gallery/535121/1793683807223_535121-1.png",
  width: 1080,
  height: 1080,
  alt: "Ivory and green wedding invitation card with a floral palace arch, elephants and peacocks (535121)",
};

/** Preserve existing filter indexing rules and canonicalize normalized inputs. */
export function weddingCardsPageDetails(params: WeddingSearchParams, resolvedPage?: number) {
  const filters = weddingFiltersFromSearchParams(params);
  const pageNumber = resolvedPage ?? parsePageNumber(params.page, COLLECTION_PAGE_SIZE);
  const filterQuery = serializeWeddingFilters(filters);
  const query = new URLSearchParams(filterQuery);
  if (pageNumber > 1) query.set("page", String(pageNumber));
  return {
    filters,
    pageNumber,
    canonical: `${WEDDING_CARDS_PATH}${query.size ? `?${query}` : ""}`,
    // Dedicated category landing pages remain indexable under their own routes.
    index: !filterQuery,
  };
}

export function getWeddingCardsMetadata(
  params: WeddingSearchParams,
  resolvedPage?: number,
  hasError = false,
): Metadata {
  const { canonical, pageNumber, index } = weddingCardsPageDetails(params, resolvedPage);
  const title = pageNumber > 1
    ? `Wedding Invitation Cards Online – Page ${pageNumber} | ${SITE_NAME}`
    : WEDDING_CARDS_TITLE;
  const url = siteUrl(canonical);
  const directives = {
    index: index && !hasError,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large" as const,
    "max-snippet": -1,
  };
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { absolute: title },
    description: WEDDING_CARDS_DESCRIPTION,
    keywords: null,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: WEDDING_CARDS_DESCRIPTION,
      url,
      type: "website",
      locale: "en_IN",
      siteName: SITE_NAME,
      images: [WEDDING_CARDS_SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: WEDDING_CARDS_DESCRIPTION,
      images: [WEDDING_CARDS_SOCIAL_IMAGE],
    },
    robots: { ...directives, googleBot: directives },
  };
}
