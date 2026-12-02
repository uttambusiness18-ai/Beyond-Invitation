"use client";

import { useId } from "react";
import { Dialog, DialogTrigger, Modal, ModalOverlay } from "react-aria-components";
import { SlidersHorizontal, X } from "lucide-react";
import type { CatalogPrice, CatalogSort } from "@/lib/catalog-browse-options";
import type { useCatalogPagination } from "@/components/useCatalogPagination";
import { CatalogPaginationControls } from "@/components/PaginatedProductGrid";
import { ProductGrid } from "@/components/ProductGrid";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type Props = {
  pagination: ReturnType<typeof useCatalogPagination>;
  priceRanges: readonly { key: CatalogPrice; label: string }[];
  sortOptions: readonly { key: string; label: string }[];
  priorityFirstImage?: boolean;
};

export default function CatalogSidebarGrid({ pagination, priceRanges, sortOptions, priorityFirstImage = false }: Props) {
  const sortId = useId();
  const { page, price, sort, setPrice, setSort, clearFilters, loading, error } = pagination;
  const isFiltered = price !== "all" || sort !== "featured";
  const priceControls = (
    <RadioGroup value={price} onChange={(value) => setPrice(value as CatalogPrice)} className="min-w-0 gap-0.5">
      <Label className="mb-1.5 text-base font-semibold text-carbon">Price per piece</Label>
      {priceRanges.map((range) => (
        <RadioGroupItem
          key={range.key}
          value={range.key}
          className="h-auto min-h-11 w-full justify-start gap-2.5 rounded-sm border-0 py-2 text-left text-base text-ink-mid hover:text-maroon data-[selected]:font-semibold data-[selected]:text-maroon [&>[data-slot=radio-group-indicator]]:size-3.5 [&>[data-slot=radio-group-indicator]]:rounded-full [&>[data-slot=radio-group-indicator]]:border [&>[data-slot=radio-group-indicator]]:border-carbon/25 data-[selected]:[&>[data-slot=radio-group-indicator]]:border-maroon [&>[data-slot=radio-group-indicator]>span]:size-1.5"
        >
          {range.label}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );

  return (
    <div
      ref={pagination.listRef}
      tabIndex={-1}
      aria-busy={Boolean(loading)}
      className="grid scroll-mt-28 items-start gap-x-6 outline-none lg:grid-cols-[200px_minmax(0,1fr)]"
    >
      <aside aria-label="Filter products" className="hidden border-r border-carbon/10 pr-4 lg:block">
        <div className="mb-5 flex h-11 items-center justify-between gap-2 border-b border-carbon/10">
          <h2 className="text-base font-semibold text-carbon">Filters</h2>
          {isFiltered && (
            <Button variant="link" type="button" onPress={clearFilters} className="h-auto px-0 py-2 text-base text-ink-mid underline underline-offset-4 hover:text-maroon">
              Clear filters
            </Button>
          )}
        </div>
        {priceControls}
      </aside>

      <div className="min-w-0">
        <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-carbon/10 pb-2 lg:pb-0">
          <p role="status" aria-live="polite" className="text-base tabular-nums text-ink-mid">
            {loading ? "Loading designs…" : error && !page.products.length ? "Unable to load designs" : `${page.total} designs`}
          </p>
          <div className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-2">
            <DialogTrigger>
              <Button variant="ghost" type="button" className="min-h-11 gap-1.5 px-0 text-base font-semibold text-carbon focus-visible:outline-gold lg:hidden">
                <SlidersHorizontal size={14} aria-hidden="true" />
                Filters
                {isFiltered && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-maroon" />}
              </Button>
              <ModalOverlay isDismissable className="fixed inset-0 z-[200] bg-carbon/40">
                <Modal className="absolute inset-y-0 left-0 w-full max-w-sm overflow-y-auto overscroll-contain bg-[#faf8f5] shadow-2xl">
                  <Dialog aria-label="Filter products" className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none">
                    {({ close }) => (
                      <>
                        <div className="mb-6 flex items-center justify-between gap-4 border-b border-carbon/10 pb-3">
                          <h2 className="text-xl font-semibold text-maroon">Filters</h2>
                          <Button variant="ghost" type="button" aria-label="Close filters" onPress={close} className="h-auto p-3 text-carbon">
                            <X size={18} aria-hidden="true" />
                          </Button>
                        </div>
                        {priceControls}
                        <div className="mt-6 flex flex-wrap gap-3">
                          <Button type="button" onPress={close} className="h-auto flex-1 rounded-md bg-carbon px-6 py-3 text-base font-semibold text-white hover:bg-carbon-dark">
                            {loading ? "Loading designs…" : `Show ${page.total} designs`}
                          </Button>
                          {isFiltered && (
                            <Button variant="outline" type="button" onPress={clearFilters} className="h-auto rounded-md border-carbon/20 bg-white px-6 py-3 text-base font-semibold text-carbon hover:bg-paper">
                              Clear filters
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </Dialog>
                </Modal>
              </ModalOverlay>
            </DialogTrigger>
            <div className="flex items-center gap-2">
              <Label htmlFor={sortId} className="hidden text-base text-ink-mid sm:block">Sort by</Label>
              <NativeSelect
                id={sortId}
                aria-label="Sort products"
                value={sort}
                onChange={(event) => setSort(event.target.value as CatalogSort)}
                className="w-auto max-w-full [&_select]:h-11 [&_select]:cursor-pointer [&_select]:rounded-none [&_select]:border-0 [&_select]:bg-transparent [&_select]:py-2 [&_select]:pl-0 [&_select]:pr-5 [&_select]:font-semibold [&_select]:text-carbon [&_svg]:right-0 [&_svg]:size-3.5"
              >
                {sortOptions.map((option) => (
                  <NativeSelectOption key={option.key} value={option.key}>{option.label}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
        </div>

        {loading && !page.products.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="min-w-0 motion-safe:animate-pulse">
                <div className="aspect-square bg-neutral-100" />
                <div className="mt-2 h-4 w-4/5 bg-neutral-100" />
                <div className="mt-2 h-4 w-1/2 bg-neutral-100" />
              </div>
            ))}
          </div>
        ) : page.products.length ? (
          <ProductGrid
            products={page.products}
            priorityFirstImage={priorityFirstImage}
            imageSizes="(min-width:1800px) 363px, (min-width:1024px) calc(25vw - 87px), (min-width:768px) calc(33.333vw - 29.333px), (min-width:640px) calc(50vw - 34px), calc(50vw - 22px)"
          />
        ) : !error ? (
          <div className="border border-carbon/10 bg-white px-6 py-12 text-center">
            <p className="text-xl font-normal text-maroon">No designs match these filters.</p>
            {isFiltered && (
              <Button variant="outline" type="button" onPress={clearFilters} className="mt-5 h-auto rounded-md border-carbon/20 bg-white px-6 py-3 text-base font-semibold text-carbon hover:bg-paper">
                Clear filters
              </Button>
            )}
          </div>
        ) : null}

        <div className="mt-10 text-center">
          {page.products.length > 0 && (
            <p className="text-base text-ink-mid">
              Showing {pagination.rangeStart}–{pagination.rangeEnd} of {page.total} designs
            </p>
          )}
          <CatalogPaginationControls {...pagination} />
        </div>
      </div>
    </div>
  );
}
