"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import type { ProductCategory } from "@/types";
import type { CatalogBrowsePage } from "@/lib/catalog-browse-options";
import FilterableProductGrid from "@/components/FilterableProductGrid";
import ProductFaq from "@/components/ProductFaq";
import styles from "@/components/ProductListing.module.css";

type CategoryCollectionPageClientProps = {
  categoryName: string;
  categoryDescription?: string;
  initialPage: CatalogBrowsePage;
  initialPageNumber?: number;
  category: ProductCategory;
  errorMessage?: string;
};

export default function CategoryCollectionPageClient({
  categoryName,
  categoryDescription = "",
  initialPage,
  initialPageNumber,
  category,
  errorMessage = "",
}: CategoryCollectionPageClientProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mounted = true;
    let cleanup: (() => void) | undefined;

    async function runAnimation() {
      try {
        const gsapModule = await import("gsap");

        if (!mounted) return;

        const gsap = gsapModule.gsap;
        const root = rootRef.current;

        if (!root) return;

        const ctx = gsap.context(() => {
          const introItems = root.querySelectorAll("[data-page-intro]");
          // Products remain visible immediately, including newly selected pages.
          gsap.fromTo(introItems, { y: 10 }, {
            y: 0,
            duration: 0.3,
            ease: "power2.out",
            clearProps: "transform",
          });
        }, root);

        cleanup = () => ctx.revert();
      } catch (error) {
        console.warn("Category collection animation failed:", error);
      }
    }

    runAnimation();

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, []);

  return (
    <main
      ref={rootRef}
      data-no-text-motion
      className="min-h-screen bg-white text-[#2a1810]"
    >
      <section className={styles.container}>
        <header className={styles.header}>
          <nav
            data-page-intro
            aria-label="Breadcrumb"
            className={styles.breadcrumb}
          >
            <Link href="/" className="transition hover:text-[#2a1810]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{categoryName}</span>
          </nav>

          <h1 data-page-intro className={styles.title}>
            {categoryName}
          </h1>

          {categoryDescription ? (
            <p data-page-intro className={styles.intro}>
              {categoryDescription}
            </p>
          ) : null}
        </header>

        {errorMessage ? (
          <div className={styles.empty}>
            <p className="text-sm font-semibold uppercase tracking-[0.1em] text-[#8b1e2d]">
              Something went wrong
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#2a1810] sm:text-3xl">
              We couldn&apos;t load this collection
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-[#806553]">
              Please refresh the page or contact us for available designs.
            </p>
          </div>
        ) : initialPage.products.length === 0 ? (
          <div className={styles.empty}>
            <h2 className="text-2xl font-semibold text-carbon">
              This collection is being refreshed
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-[#806553]">
              Please check back soon, or send us a custom enquiry.
            </p>
            <Link href="/contact" className="mt-5 inline-block text-base text-maroon underline underline-offset-4">
              Custom enquiry
            </Link>
          </div>
        ) : (
          <FilterableProductGrid initialPage={initialPage} initialPageNumber={initialPageNumber} paginationPath={`/collections/${category}`} scope={{ category }} priorityFirstImage />
        )}
      </section>
      <ProductFaq />
    </main>
  );
}
