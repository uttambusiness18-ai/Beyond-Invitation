import type { Metadata } from "next";
import { loadCatalogPage, catalogPagePath, type CatalogSearchParams } from "@/lib/catalog-page";
import { DEFAULT_OG_IMAGE, SITE_NAME, getSiteUrl, siteUrl } from "@/lib/site-config";
import { getProductPreviewImages } from "@/lib/seo-images";
import { COLLECTION_PAGE_SIZE } from "@/lib/catalog-browse-options";
import { formatProductName } from "@/lib/product-name";
import FilterableProductGrid from "@/components/FilterableProductGrid";
import ProductFaq from "@/components/ProductFaq";
import JsonLd from "@/components/seo/JsonLd";
import styles from "@/components/ProductListing.module.css";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<CatalogSearchParams> };
const description = "Explore invitation cards, wedding boxes and celebration stationery from Beyond Invitation.";

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { page, pageNumber } = await loadCatalogPage(await searchParams);
  const title = `Product Catalogue${pageNumber > 1 ? ` – Page ${pageNumber}` : ""}`;
  const canonical = catalogPagePath("/catalog", pageNumber);
  const productImages = getProductPreviewImages(page.products);
  const images = productImages.length ? productImages : [{ url: siteUrl(DEFAULT_OG_IMAGE), alt: SITE_NAME }];
  return {
    title, description,
    alternates: { canonical },
    openGraph: { title, description, url: siteUrl(canonical), type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function CatalogPage({ searchParams }: PageProps) {
  // Propagate catalogue outages instead of serving an indexable empty catalogue.
  const { page, pageNumber } = await loadCatalogPage(await searchParams);
  const canonical = siteUrl(catalogPagePath("/catalog", pageNumber));

  return (
    <main className="min-h-screen overflow-x-clip bg-white">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        url: canonical,
        name: "Product Catalogue",
        description,
        isPartOf: { "@id": `${getSiteUrl()}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: page.products.map((product, index) => ({
            "@type": "ListItem", position: (pageNumber - 1) * COLLECTION_PAGE_SIZE + index + 1,
            name: formatProductName(product.name, product.printName), url: siteUrl(`/products/${encodeURIComponent(product.slug)}`),
          })),
        },
      }} />
      <section className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>
            Product Catalogue
          </h1>
          <p className={styles.intro}>
            Discover invitations and celebration stationery for your special occasion.
          </p>
        </header>
        {page.products.length === 0 ? (
          <div className={styles.empty}>
            <h2 className="font-display text-2xl font-semibold text-carbon">No products found</h2>
            <p className="mt-3 text-base leading-6 text-ink-mid">Our collection is being updated. Please check back soon.</p>
          </div>
        ) : (
          <FilterableProductGrid initialPage={page} initialPageNumber={pageNumber} paginationPath="/catalog" priorityFirstImage />
        )}
      </section>
      <ProductFaq />
    </main>
  );
}
