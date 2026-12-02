import { COLLECTION_PAGE_SIZE } from "@/lib/catalog-browse-options";
import { buildCollectionStructuredData } from "@/lib/collection-schema";
import type { WeddingProductPage } from "@/lib/wedding-cards";

export type WeddingCardsSchemaConfig = {
  name: string;
  description: string;
  faqs: readonly { question: string; answer: string }[];
};

type CollectionSchemaInput = WeddingCardsSchemaConfig & {
  page: WeddingProductPage;
  canonical: string;
  pageNumber: number;
};

/** Describe the rendered collection, referencing the existing business entities. */
export function buildWeddingCardsStructuredData({
  page,
  canonical,
  pageNumber,
  name,
  description,
  faqs,
}: CollectionSchemaInput) {
  return buildCollectionStructuredData({
    products: page.products,
    canonical,
    pageNumber: page.pageNumber ?? pageNumber,
    pageSize: COLLECTION_PAGE_SIZE,
    name,
    description,
    breadcrumbName: "Wedding Cards",
    listName: "Wedding invitation card designs",
    faqs,
  });
}
