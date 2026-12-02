import type { Metadata } from "next";
import { cache } from "react";
import WeddingCardsCollection from "@/components/wedding-cards/WeddingCardsCollection";
import {
  WeddingCardsBreadcrumb,
  WeddingCardsIntro,
} from "@/components/wedding-cards/WeddingCardsIntro";
import { fetchWeddingProductPage } from "@/lib/catalog-browse";
import { COLLECTION_PAGE_SIZE } from "@/lib/catalog-browse-options";
import { parsePageNumber } from "@/lib/pagination";
import {
  facetCounts,
  weddingFiltersFromSearchParams,
  type WeddingFilters,
  type WeddingProductPage,
  type WeddingSearchParams,
} from "@/lib/wedding-cards";
import {
  getWeddingCardsMetadata,
  weddingCardsPageDetails,
  WEDDING_CARDS_DESCRIPTION,
} from "@/lib/wedding-cards-seo";
import { WEDDING_COLLECTION_FAQS } from "@/lib/wedding-cards-content";

export const dynamic = "force-dynamic";
export const revalidate = 60;
// Primitive keys keep metadata and the rendered catalogue on the same result.
const readPage = cache(
  async (
    type: WeddingFilters["type"],
    price: WeddingFilters["price"],
    sort: WeddingFilters["sort"],
    requestedPage: number,
  ) => {
    let initialPage: WeddingProductPage = {
      products: [],
      nextOffset: null,
      total: 0,
      facets: facetCounts([]),
    };
    let errorMessage = "";
    try {
      initialPage = await fetchWeddingProductPage({
        filters: { type, price, sort },
        offset: (requestedPage - 1) * COLLECTION_PAGE_SIZE,
      });
    } catch (error) {
      console.error("Wedding cards page Catalogue fetch failed:", error);
      errorMessage = "Unable to load wedding cards.";
    }
    return { initialPage, errorMessage };
  },
);

async function loadPage(params: WeddingSearchParams) {
  const initialFilters = weddingFiltersFromSearchParams(params);
  const requestedPage = parsePageNumber(params.page, COLLECTION_PAGE_SIZE);
  const result = await readPage(
    initialFilters.type,
    initialFilters.price,
    initialFilters.sort,
    requestedPage,
  );
  const pageNumber = result.initialPage.pageNumber ?? requestedPage;
  return {
    ...result,
    initialFilters,
    ...weddingCardsPageDetails(params, pageNumber),
  };
}

type PageProps = { searchParams: Promise<WeddingSearchParams> };

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const { pageNumber, errorMessage } = await loadPage(params);
  return getWeddingCardsMetadata(params, pageNumber, Boolean(errorMessage));
}

export default async function WeddingCardsPage({ searchParams }: PageProps) {
  const { initialPage, initialFilters, pageNumber, errorMessage } =
    await loadPage(await searchParams);
  return (
    <WeddingCardsCollection
      title="Indian Wedding Invitation Cards"
      headerContent={<WeddingCardsBreadcrumb />}
      intro={<WeddingCardsIntro />}
      initialPage={{ ...initialPage, pageNumber }}
      initialFilters={initialFilters}
      errorMessage={errorMessage}
      faqs={WEDDING_COLLECTION_FAQS}
      structuredData={{
        name: "Indian Wedding Invitation Cards",
        description: WEDDING_CARDS_DESCRIPTION,
        faqs: WEDDING_COLLECTION_FAQS,
      }}
    />
  );
}
