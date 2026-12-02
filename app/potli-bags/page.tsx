import type { Metadata } from "next";

import FilterableProductGrid from "@/components/FilterableProductGrid";
import ProductFaq from "@/components/ProductFaq";
import styles from "@/components/ProductListing.module.css";
import {
  catalogPagePath,
  loadCatalogPage,
  type CatalogSearchParams,
} from "@/lib/catalog-page";
import { getProductPreviewImages } from "@/lib/seo-images";
import { DEFAULT_OG_IMAGE, SITE_NAME, siteUrl } from "@/lib/site-config";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const PAGE_PATH = "/potli-bags";
const SCOPE = { subjects: ["potli bags"] };
const DESCRIPTION =
  "Explore potli bags for wedding favours, festive gifting and special occasions at Beyond Invitation.";

type PageProps = { searchParams: Promise<CatalogSearchParams> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { page, pageNumber } = await loadCatalogPage(await searchParams ?? {}, SCOPE);
  const title = `Potli Bags${pageNumber > 1 ? ` – Page ${pageNumber}` : ""}`;
  const canonical = catalogPagePath(PAGE_PATH, pageNumber);
  const previews = getProductPreviewImages(page.products);
  const images = previews.length
    ? previews
    : [{ url: siteUrl(DEFAULT_OG_IMAGE), alt: SITE_NAME }];

  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical },
    openGraph: {
      title,
      description: DESCRIPTION,
      url: siteUrl(canonical),
      type: "website",
      images,
    },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION, images },
  };
}

export default async function PotliBagsPage({ searchParams }: PageProps) {
  const { page, pageNumber } = await loadCatalogPage(await searchParams ?? {}, SCOPE);

  return (
    <main data-no-text-motion className="min-h-screen overflow-x-clip bg-white text-ink">
      <section
        id="collection"
        aria-labelledby="potli-bags-title"
        className={styles.container}
      >
        <header className={styles.header}>
          <h1
            id="potli-bags-title"
            className={styles.title}
          >
            Potli Bags
          </h1>
        </header>
        {page.total === 0 ? (
          <p className={styles.empty}>
            No potli bags found. Please check back soon.
          </p>
        ) : (
          <FilterableProductGrid
            initialPage={page}
            initialPageNumber={pageNumber}
            paginationPath={PAGE_PATH}
            scope={SCOPE}
            priorityFirstImage
          />
        )}
      </section>
      <ProductFaq />
    </main>
  );
}
