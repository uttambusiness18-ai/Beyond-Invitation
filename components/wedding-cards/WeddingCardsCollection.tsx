import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  WEDDING_FAQS,
  WEDDING_BOX_FAQS,
  type WeddingProductPage,
  type WeddingFilters,
  type WeddingCollectionType,
} from "@/lib/wedding-cards";
import { WeddingCardsMotion } from "@/components/wedding-cards/WeddingCardsMotion";
import WeddingCardsBrowser, {
  WeddingCardsSkeleton,
} from "@/components/wedding-cards/WeddingCardsBrowser";
import ProductFaq from "@/components/ProductFaq";
import { mergeProductFaqs } from "@/lib/product-faqs";
import WeddingCardsStructuredData from "@/components/wedding-cards/WeddingCardsStructuredData";
import type { WeddingCardsSchemaConfig } from "@/lib/wedding-cards-schema";
import styles from "@/components/ProductListing.module.css";

export default function WeddingCardsCollection({
  title = "Wedding cards",
  initialPage,
  initialFilters,
  collectionType,
  errorMessage = "",
  emptyTitle = "No wedding cards just yet",
  intro,
  headerContent,
  children,
  faqs,
  faqTitle = "FAQs",
  structuredData,
}: {
  title?: string;
  initialPage: WeddingProductPage;
  initialFilters: WeddingFilters;
  collectionType?: WeddingCollectionType;
  errorMessage?: string;
  emptyTitle?: string;
  intro?: ReactNode;
  headerContent?: ReactNode;
  children?: ReactNode;
  faqs?: readonly { question: string; answer: string }[];
  faqTitle?: string;
  structuredData?: WeddingCardsSchemaConfig;
}) {
  const productLabel =
    collectionType === "boxes" ? "wedding boxes" : "wedding cards";
  const faqItems = mergeProductFaqs(
    faqs ??
      structuredData?.faqs ??
      (collectionType === "boxes" ? WEDDING_BOX_FAQS : WEDDING_FAQS),
  );
  const schema = structuredData
    ? { ...structuredData, faqs: faqItems }
    : undefined;

  return (
    <WeddingCardsMotion>
      <section
        id="collection"
        aria-labelledby="wedding-cards-title"
        className={styles.container}
      >
        <header className={styles.header}>
          {headerContent}
          <h1 id="wedding-cards-title" className={styles.title}>
            {title}
          </h1>
          {intro && <p className={styles.intro}>{intro}</p>}
        </header>
        {errorMessage || !initialPage.facets.categoryTotal ? (
          <div className={styles.empty}>
            {schema && (
              <WeddingCardsStructuredData
                page={{ ...initialPage, products: [] }}
                filters={initialFilters}
                pageNumber={initialPage.pageNumber ?? 1}
                config={schema}
              />
            )}
            <h2 className="text-2xl font-normal text-maroon">
              {errorMessage ? `Unable to load ${productLabel}.` : emptyTitle}
            </h2>
            <p className="mt-3 text-base leading-8 text-ink-mid">
              {errorMessage
                ? "Please try again, or contact us for available designs."
                : "This collection is being updated. Please check back soon or contact us for help finding your invitation."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="https://wa.me/917044815488"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-carbon px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-carbon-dark"
              >
                Chat on WhatsApp
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-full border border-carbon/20 bg-white px-6 py-3 text-base font-semibold text-carbon transition-colors hover:bg-paper"
              >
                Contact us
              </Link>
            </div>
          </div>
        ) : (
          <Suspense
            fallback={<WeddingCardsSkeleton productLabel={productLabel} />}
          >
            <WeddingCardsBrowser
              initialPage={initialPage}
              initialFilters={initialFilters}
              collectionType={collectionType}
              structuredData={schema}
            />
          </Suspense>
        )}
      </section>
      {children}
      <ProductFaq title={faqTitle} items={faqItems} />
    </WeddingCardsMotion>
  );
}
