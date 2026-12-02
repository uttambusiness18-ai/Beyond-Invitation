import { formatProductName } from "@/lib/product-name";
import { getPublicProductImageUrls } from "@/lib/seo-images";
import { getSiteUrl, siteUrl } from "@/lib/site-config";

export type CollectionSchemaConfig = {
  name: string;
  description: string;
  breadcrumbName: string;
  listName: string;
  faqs?: readonly { question: string; answer: string }[];
};

export type CollectionSchemaProduct = {
  slug: string;
  name: string;
  printName?: string;
  image?: string;
  images?: readonly string[];
};

type CollectionSchemaInput = CollectionSchemaConfig & {
  products: readonly CollectionSchemaProduct[];
  canonical: string;
  pageNumber: number;
  pageSize: number;
};

/** Describe only the visible collection, referencing the existing business IDs. */
export function buildCollectionStructuredData({
  products,
  canonical,
  pageNumber,
  pageSize,
  name,
  description,
  breadcrumbName,
  listName,
  faqs = [],
}: CollectionSchemaInput) {
  const origin = getSiteUrl();
  const url = siteUrl(canonical);
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumbs`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: breadcrumbName, item: url },
    ],
  };
  const collection = {
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name,
    description,
    inLanguage: "en-IN",
    isPartOf: { "@id": `${origin}/#website` },
    publisher: { "@id": `${origin}/#organization` },
    about: { "@id": `${origin}/#brand` },
    breadcrumb: { "@id": breadcrumbs["@id"] },
    ...(products.length ? { mainEntity: { "@id": `${url}#designs` } } : {}),
    ...(faqs.length ? { hasPart: { "@id": `${url}#faq` } } : {}),
  };
  const designs = {
    "@type": "ItemList",
    "@id": `${url}#designs`,
    name: listName,
    // Preserve the rendered order and page offset. Product offers and ratings
    // belong on the individual product pages, not this collection graph.
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: (pageNumber - 1) * pageSize + index + 1,
      name: formatProductName(product.name, product.printName),
      url: siteUrl(`/products/${encodeURIComponent(product.slug)}`),
      image: getPublicProductImageUrls(product.images ?? (product.image ? [product.image] : []))[0],
    })),
  };
  const faq = {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    isPartOf: { "@id": collection["@id"] },
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      collection,
      breadcrumbs,
      ...(products.length ? [designs] : []),
      ...(faqs.length ? [faq] : []),
    ],
  };
}
