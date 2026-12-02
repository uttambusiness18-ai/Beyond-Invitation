import Link from "next/link";

import FilterableProductGrid from "@/components/FilterableProductGrid";
import type { CatalogNavigation } from "@/components/useCatalogPagination";
import CollectionStructuredData from "@/components/seo/CollectionStructuredData";
import type { CollectionSchemaConfig } from "@/lib/collection-schema";
import type { CatalogBrowsePage, CatalogScope } from "@/lib/catalog-browse-options";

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
  eyebrow = "Collection",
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
  gridTitle = "Choose your favourite design",
  priorityFirstImage = false,
  structuredData,
  accentIcon = "✦",
}: CollectionPageShellProps) {
  return (
    <div className="bg-white">
      {structuredData && paginationPath && (errorMessage || initialPage.products.length === 0) ? (
        <CollectionStructuredData products={[]} config={structuredData}
          canonical={initialPageNumber && initialPageNumber > 1 ? `${paginationPath}?page=${initialPageNumber}` : paginationPath}
          pageNumber={initialPageNumber ?? 1} />
      ) : null}
      <section className="border-b border-gold/20 bg-gradient-to-br from-paper via-white to-[#fff8f2]">
        <div className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink-mid">
            {breadcrumb.map((item, index) => (
              <div key={`${item.label}-${index}`} className="flex items-center gap-2">
                {item.href ? (
                  <Link
                    href={item.href}
                    className="font-medium text-carbon transition hover:text-maroon"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span aria-current={index === breadcrumb.length - 1 ? "page" : undefined} className="font-medium text-maroon">{item.label}</span>
                )}

                {index < breadcrumb.length - 1 && (
                  <span aria-hidden="true" className="text-gold">/</span>
                )}
              </div>
            ))}
          </nav>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-base shadow-sm ring-1 ring-gold/20">
                  {accentIcon}
                </span>

                <span className="rounded-full bg-maroon/10 px-3 py-1 text-sm font-semibold uppercase tracking-[0.1em] text-maroon">
                  {eyebrow}
                </span>
              </div>

              <h1 className="font-serif text-3xl font-semibold leading-tight text-maroon sm:text-4xl">
                {title}
              </h1>

              <p className="mt-2 max-w-2xl text-base leading-6 text-ink-mid">
                {description}
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-gold/20 bg-white/80 px-4 py-3 shadow-sm backdrop-blur">
              <div className="h-9 w-px bg-gold/30" />

              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
                  Collection
                </p>
                <p className="text-base font-semibold text-carbon">
                  {initialPage.total}{" "}
                  {initialPage.total === 1 ? "Product" : "Products"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1800px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        {errorMessage ? (
          <div className="min-w-0 break-words rounded-3xl border border-red-200 bg-red-50 p-6 [overflow-wrap:anywhere]">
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
              Please try again shortly or contact us for help finding your invitation.
            </div>
          </div>
        ) : initialPage.products.length === 0 ? (
          <div className="rounded-3xl border border-gold/20 bg-paper/60 p-8 text-center">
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
          <>
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
                  Browse Designs
                </p>

                <h2 className="mt-1 font-serif text-2xl font-semibold text-carbon">
                  {gridTitle}
                </h2>
              </div>
            </div>

            <FilterableProductGrid initialPage={initialPage} scope={scope}
              paginationPath={paginationPath} initialPageNumber={initialPageNumber}
              priorityFirstImage={priorityFirstImage} structuredData={structuredData} />
          </>
        )}
      </section>
    </div>
  );
}
