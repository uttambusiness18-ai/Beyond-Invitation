import JsonLd from "@/components/seo/JsonLd";
import { buildWeddingCardsStructuredData, type WeddingCardsSchemaConfig } from "@/lib/wedding-cards-schema";
import { weddingCardsPageDetails } from "@/lib/wedding-cards-seo";
import type { WeddingFilters, WeddingProductPage } from "@/lib/wedding-cards";

/** Shared SSR/client rendering keeps the schema aligned with the visible grid. */
export default function WeddingCardsStructuredData({
  page,
  filters,
  pageNumber,
  config,
}: {
  page: WeddingProductPage;
  filters: WeddingFilters;
  pageNumber: number;
  config: WeddingCardsSchemaConfig;
}) {
  const { canonical } = weddingCardsPageDetails(filters, pageNumber);
  return (
    <JsonLd data={buildWeddingCardsStructuredData({
      ...config,
      name: `${config.name}${pageNumber > 1 ? ` – Page ${pageNumber}` : ""}`,
      // The browser's current page is authoritative while filters are changing.
      page: { ...page, pageNumber },
      pageNumber,
      canonical,
    })} />
  );
}
