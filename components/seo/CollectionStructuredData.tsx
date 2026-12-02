import JsonLd from "@/components/seo/JsonLd";
import { COLLECTION_PAGE_SIZE } from "@/lib/catalog-browse-options";
import {
  buildCollectionStructuredData,
  type CollectionSchemaConfig,
  type CollectionSchemaProduct,
} from "@/lib/collection-schema";

/** Can be rendered on the server and again from a grid's current client state. */
export default function CollectionStructuredData({
  products,
  canonical,
  pageNumber,
  config,
}: {
  products: readonly CollectionSchemaProduct[];
  canonical: string;
  pageNumber: number;
  config: CollectionSchemaConfig;
}) {
  return <JsonLd data={buildCollectionStructuredData({
    ...config,
    name: `${config.name}${pageNumber > 1 ? ` – Page ${pageNumber}` : ""}`,
    products,
    canonical,
    pageNumber,
    pageSize: COLLECTION_PAGE_SIZE,
  })} />;
}
