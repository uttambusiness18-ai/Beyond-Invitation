"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { useCurrency } from "@/components/CurrencyProvider";
import {
  CATALOGUE_RANGES,
  formatCatalogueRange,
  type CatalogueRange,
  type CatalogueRangePreview,
} from "@/lib/catalogue-ranges";
import CatalogueModal from "./CatalogueModal";

export default function ShopByPrice({
  previews,
}: {
  previews: CatalogueRangePreview[];
}) {
  const { formatPrice } = useCurrency();
  const [selectedRange, setSelectedRange] = useState<CatalogueRange | null>(
    null,
  );
  const [failedImages, setFailedImages] = useState<string[]>([]);

  return (
    <section
      aria-labelledby="shop-by-price-heading"
      className="bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1720px] px-5 sm:px-8 lg:px-[60px]">
        <h2
          id="shop-by-price-heading"
          className="mb-8 text-[1.875rem] font-semibold leading-tight tracking-[0.035em] text-[#171717] sm:mb-12 sm:text-[2.125rem]"
        >
          Shop by Price
        </h2>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {CATALOGUE_RANGES.map((range) => {
            const labels = formatCatalogueRange(range, formatPrice);
            const image = previews.find(
              (preview) => preview.rangeId === range.id,
            )?.image;
            return (
              <button
                key={range.id}
                type="button"
                aria-label={`Shop wedding cards: ${labels.price}`}
                aria-haspopup="dialog"
                data-price-range={range.id}
                data-featured-product={image?.slug}
                onClick={() => setSelectedRange(range)}
                className="group relative isolate aspect-[13/15] min-w-0 overflow-hidden rounded-lg bg-[linear-gradient(135deg,#f1d9c9,#f9ecdf)] text-left text-[#830707] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#830707]"
              >
                <span className="absolute inset-x-0 bottom-12 top-0 sm:bottom-14">
                  {image && !failedImages.includes(image.src) ? (
                    <ProductImage
                      src={image.src}
                      alt={image.alt}
                      fill
                      sizes="(min-width: 1720px) 312px, (min-width: 1024px) calc((100vw - 160px) / 5), (min-width: 640px) calc((100vw - 84px) / 3), calc((100vw - 50px) / 2)"
                      quality={90}
                      storageTransform
                      loading="lazy"
                      className="object-contain p-2 mix-blend-multiply motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.035] sm:p-3"
                      onError={() =>
                        setFailedImages((failed) => [...failed, image.src])
                      }
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center px-4 text-center text-sm text-[#80614e]">
                      Explore wedding cards
                    </span>
                  )}
                </span>
                <span className="absolute inset-x-0 bottom-0 flex min-h-12 items-center gap-1.5 px-3 pb-1 text-[0.9rem] font-medium tracking-[0.025em] sm:min-h-14 sm:px-4 sm:text-base xl:px-5 xl:text-lg">
                  {labels.title}
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedRange && (
        <CatalogueModal
          key={selectedRange.id}
          range={selectedRange}
          onClose={() => setSelectedRange(null)}
        />
      )}
    </section>
  );
}
