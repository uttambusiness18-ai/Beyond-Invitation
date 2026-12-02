"use client";

import { useId, type Ref } from "react";
import { ChevronDown, Plus } from "lucide-react";
import styles from "./ProductListing.module.css";

type Props = {
  total: number;
  loading?: boolean;
  error?: boolean;
  sort: string;
  defaultSort: string;
  onSortChange: (value: string) => void;
  sortOptions: readonly { key: string; label: string }[];
  filterActive?: boolean;
  filterOpen?: boolean;
  onOpenFilters: () => void;
  filterButtonRef?: Ref<HTMLButtonElement>;
};

export default function ProductListingToolbar({
  total,
  loading,
  error,
  sort,
  defaultSort,
  onSortChange,
  sortOptions,
  filterActive,
  filterOpen,
  onOpenFilters,
  filterButtonRef,
}: Props) {
  const sortId = useId();
  return (
    <div className={styles.toolbar} data-catalogue-toolbar>
      <div className={styles.controls}>
        <button
          ref={filterButtonRef}
          type="button"
          className={styles.filterButton}
          aria-haspopup="dialog"
          aria-expanded={filterOpen}
          onClick={onOpenFilters}
        >
          Filter
          {filterActive ? (
            <span className={styles.activeDot} aria-label="Filters applied" />
          ) : (
            <Plus aria-hidden="true" strokeWidth={1} />
          )}
        </button>
        <div className={styles.sort}>
          <label htmlFor={sortId} className="sr-only">
            Sort products
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
          >
            {sortOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {sort === defaultSort && option.key === defaultSort
                  ? "Sort by"
                  : option.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" strokeWidth={1} />
        </div>
      </div>
      <p className={styles.count} role="status" aria-live="polite">
        {loading
          ? "Loading products…"
          : error
            ? "Products unavailable"
            : `${total} ${total === 1 ? "product" : "products"}`}
      </p>
    </div>
  );
}
