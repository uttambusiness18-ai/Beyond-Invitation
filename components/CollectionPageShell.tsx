import Link from "next/link";

import FilterableProductGrid from "@/components/FilterableProductGrid";
import ProductFaq from "@/components/ProductFaq";
import { mergeProductFaqs } from "@/lib/product-faqs";
import type { CatalogNavigation } from "@/components/useCatalogPagination";
import CollectionStructuredData from "@/components/seo/CollectionStructuredData";
import type { CollectionSchemaConfig } from "@/lib/collection-schema";
import type {
  CatalogBrowsePage,
  CatalogScope,
} from "@/lib/catalog-browse-options";
import styles from "./ProductListing.module.css";

type BreadcrumbItem = {
  label: string;
  href?: string;
};

type CollectionPageShellProps = CatalogNavigation & {
  eyebrow?: string;
  title: string;
  description: string;
  initialPage: CatalogBrowsePage;
  scope: CatalogScope;
  errorMessage?: string;
  emptyTitle: string;
  emptyDescription: string;
  breadcrumb: BreadcrumbItem[];
  accentIcon?: string;
  gridTitle?: string;
  priorityFirstImage?: boolean;
  structuredData?: CollectionSchemaConfig;
};

export default function CollectionPageShell({
  title,
  description,
  initialPage,
  scope,
  errorMessage = "",
  emptyTitle,
  emptyDescription,
  breadcrumb,
  paginationPath,
  initialPageNumber,
  priorityFirstImage = false,
  structuredData,
  accentIcon = "✦",
}: CollectionPageShellProps) {
  const faqs = mergeProductFaqs(structuredData?.faqs);
  const schemaConfig = structuredData ? { ...structuredData, faqs } : undefined;
  return (
    <div className="bg-white">
      {schemaConfig &&
      paginationPath &&
      (errorMessage || initialPage.products.length === 0) ? (
        <CollectionStructuredData
          products={[]}
          config={schemaConfig}
          canonical={
            initialPageNumber && initialPageNumber > 1
              ? `${paginationPath}?page=${initialPageNumber}`
              : paginationPath
          }
          pageNumber={initialPageNumber ?? 1}
        />
      ) : null}
      <section className={styles.container}>
        <header className={styles.header}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            {breadcrumb.map((item, index) => (
              <div
                key={`${item.label}-${index}`}
                className="flex items-center gap-2"
              >
                {item.href ? (
                  <Link
                    href={item.href}
                    className="font-medium text-carbon transition hover:text-maroon"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={
                      index === breadcrumb.length - 1 ? "page" : undefined
                    }
                    className="font-medium text-maroon"
                  >
                    {item.label}
                  </span>
                )}

                {index < breadcrumb.length - 1 && (
                  <span aria-hidden="true" className="text-gold">
                    /
                  </span>
                )}
              </div>
            ))}
          </nav>

          <h1 className={styles.title}>{title}</h1>
          <p className={styles.intro}>{description}</p>
        </header>
        {errorMessage ? (
          <div className={styles.empty}>
            <p className="text-sm font-semibold uppercase tracking-[0.1em] text-red-700">
              Collection unavailable
            </p>

            <h2 className="mt-2 font-serif text-2xl font-semibold text-red-900">
              Couldn&apos;t load this collection
            </h2>

            <p className="mt-3 text-base leading-6 text-red-700">
              We couldn&apos;t retrieve the products for this collection.
            </p>

            <div className="mt-4 rounded-2xl bg-white/80 p-4 text-base leading-6 text-red-700">
              Please try again shortly or contact us for help finding your
              invitation.
            </div>
          </div>
        ) : initialPage.products.length === 0 ? (
          <div className={styles.empty}>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl shadow-sm ring-1 ring-gold/20">
              {accentIcon}
            </div>

            <h2 className="mt-4 font-serif text-2xl font-semibold text-maroon">
              {emptyTitle}
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-base leading-6 text-ink-mid">
              {emptyDescription}
            </p>

            <Link
              href="/"
              className="mt-5 inline-flex rounded-full bg-maroon px-5 py-2.5 text-base font-semibold text-white transition hover:bg-maroon-dark"
            >
              Back to Home
            </Link>
          </div>
        ) : (
          <FilterableProductGrid
            initialPage={initialPage}
            scope={scope}
            paginationPath={paginationPath}
            initialPageNumber={initialPageNumber}
            priorityFirstImage={priorityFirstImage}
            structuredData={schemaConfig}
          />
        )}
      </section>
      <ProductFaq items={faqs} />
    </div>
  );
}
