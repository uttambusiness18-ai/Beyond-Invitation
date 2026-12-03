"use client";

import { useId, useState } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { X } from "lucide-react";
import type { CatalogBrowsePage, CatalogPrice, CatalogScope, CatalogSort } from "@/lib/catalog-browse-options";
import { useCatalogPagination, type CatalogNavigation } from "@/components/useCatalogPagination";
import { CatalogPaginationControls } from "@/components/PaginatedProductGrid";
import { ProductGrid } from "./ProductGrid";
import ProductListingToolbar from "./ProductListingToolbar";
import CollectionStructuredData from "@/components/seo/CollectionStructuredData";
import { useCurrency } from "@/components/CurrencyProvider";
import type { CollectionSchemaConfig } from "@/lib/collection-schema";
import styles from "./ProductListing.module.css";

const SORT_OPTIONS = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price: Low to High" },
  { key: "price-desc", label: "Price: High to Low" },
  { key: "discount", label: "Biggest Discount" },
];

interface FilterableProductGridProps extends CatalogNavigation {
  initialPage: CatalogBrowsePage;
  scope?: CatalogScope;
  priorityFirstImage?: boolean;
  structuredData?: CollectionSchemaConfig;
}

export default function FilterableProductGrid({
  initialPage, scope = {}, paginationPath, initialPageNumber,
  priorityFirstImage = false, structuredData,
}: FilterableProductGridProps) {
  const { formatPrice } = useCurrency();
  const money = (amount: number) => formatPrice(amount, { minimumFractionDigits: 0 });
  const priceRanges: readonly { key: CatalogPrice; label: string }[] = [
    { key: "all", label: "All prices" },
    { key: "under-100", label: `Under ${money(100)}` },
    { key: "100-300", label: `${money(100)} – ${money(300)}` },
    { key: "300-1000", label: `${money(300)} – ${money(1000)}` },
    { key: "above-1000", label: `Above ${money(1000)}` },
  ];
  const pagination = useCatalogPagination(initialPage, scope, { paginationPath, initialPageNumber });
  const { page, price, sort, setPrice, setSort, clearFilters, loading, error } = pagination;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const priceName = useId();
  const isFiltered = price !== "all" || sort !== "featured";

  return (
    <>
      {structuredData && paginationPath && (
        <CollectionStructuredData config={structuredData} products={page.products}
          canonical={initialPageNumber && initialPageNumber > 1 ? `${paginationPath}?page=${initialPageNumber}` : paginationPath}
          pageNumber={pagination.currentPage} />
      )}
      <div ref={pagination.listRef} tabIndex={-1} className={styles.results}>
        <ProductListingToolbar total={page.total} loading={Boolean(loading)}
          error={Boolean(error && !page.products.length)} sort={sort} defaultSort="featured"
          onSortChange={(value) => setSort(value as CatalogSort)} sortOptions={SORT_OPTIONS}
          filterActive={price !== "all"} filterOpen={filtersOpen} onOpenFilters={() => setFiltersOpen(true)} />
        {isFiltered && (
          <div className={styles.appliedFilters}>
            {price !== "all" && <span>{priceRanges.find((range) => range.key === price)?.label}</span>}
            <button type="button" onClick={clearFilters} className={styles.clearFilters}>Clear filters</button>
          </div>
        )}
        <div aria-busy={Boolean(loading)}>
          {loading && !page.products.length ? (
            <div className={styles.grid} aria-hidden="true">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="min-w-0 motion-safe:animate-pulse">
                  <div className="aspect-square bg-neutral-100" />
                  <div className="mt-3 h-4 w-4/5 bg-neutral-100" />
                  <div className="mt-2 h-4 w-1/2 bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : page.products.length ? (
            <ProductGrid products={page.products} priorityFirstImage={priorityFirstImage} variant="listing" />
          ) : !error ? (
            <div className={styles.empty}>
              <h2>No products match these filters.</h2>
              {isFiltered && <button type="button" onClick={clearFilters} className={`mt-5 ${styles.clearFilters}`}>Clear filters</button>}
            </div>
          ) : null}
        </div>
        <div className={styles.pagination}>
          {page.products.length > 0 && <p>Showing {pagination.rangeStart}–{pagination.rangeEnd} of {page.total} products</p>}
          <CatalogPaginationControls {...pagination} />
        </div>
      </div>
      <ModalOverlay isOpen={filtersOpen} onOpenChange={setFiltersOpen} isDismissable className={styles.filterOverlay}>
        <Modal className={styles.filterPanel}>
          <Dialog aria-label="Filter products" className={styles.filterDialog}>
            {({ close }) => (
              <>
                <div className={styles.filterHeading}>
                  <h2>Filter products</h2>
                  <button type="button" aria-label="Close filters" onClick={close} className={styles.closeButton}><X size={20} strokeWidth={1.5} /></button>
                </div>
                <fieldset className={styles.priceOptions}>
                  <legend>Price per piece</legend>
                  {priceRanges.map((range) => (
                    <label key={range.key} className={styles.priceOption}>
                      <input type="radio" name={priceName} value={range.key} checked={price === range.key} onChange={() => setPrice(range.key)} />
                      {range.label}
                    </label>
                  ))}
                </fieldset>
                <div className={styles.filterActions}>
                  <button type="button" onClick={close} className={styles.showProducts}>
                    {loading ? "Loading products…" : error ? "View products" : `Show ${page.total} products`}
                  </button>
                  {isFiltered && <button type="button" onClick={clearFilters} className={styles.clearFilters}>Clear filters</button>}
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}
