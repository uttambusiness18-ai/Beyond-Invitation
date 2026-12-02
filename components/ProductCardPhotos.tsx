"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { Product } from "@/types";
import Link from "@/components/NavigationLink";
import ProductImage from "@/components/ProductImage";
import { productImageAlt } from "@/lib/product-name";
import styles from "./ProductListing.module.css";

interface CardPhotosProps {
  product: Product;
  title: string;
  src: string;
  imageSizes: string;
  imageAlt?: string;
  priority: boolean;
  discount: number;
  placeholderLabel: string;
  variant?: "default" | "listing";
}

export default function ProductCardPhotos({
  product,
  title,
  src,
  imageSizes,
  imageAlt,
  priority,
  discount,
  placeholderLabel,
  variant = "default",
}: CardPhotosProps) {
  const [failed, setFailed] = useState(false);
  const hasImage = Boolean(src && !failed);

  return (
    <div className="relative isolate col-start-1 row-start-1">
      <Link
        href={`/products/${product.slug}`}
        aria-label={`View ${title}`}
        className={`product-card-image relative flex aspect-square w-full items-center justify-center overflow-hidden focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-carbon ${variant === "listing" ? styles.cardImage : ""}`}
      >
        {hasImage ? (
          <ProductImage
            key={src}
            src={src}
            alt={imageAlt || productImageAlt(title, product.description)}
            fill
            sizes={imageSizes}
            quality={75}
            storageTransform
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            unoptimized={src.startsWith("http://")}
            onError={() => setFailed(true)}
            className="object-contain"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center text-neutral-600">
            <ImageOff aria-hidden="true" className="h-8 w-8" strokeWidth={1} />
            <span className="text-sm">{placeholderLabel}</span>
          </div>
        )}
      </Link>

      {discount > 0 && (
        <span
          className={`pointer-events-none absolute left-2.5 top-2.5 z-10 text-white ${variant === "listing" ? styles.saleBadge : "bg-[#b91c0c] px-3 py-1 text-xs font-semibold leading-normal"}`}
        >
          −{discount}%
        </span>
      )}
    </div>
  );
}
