"use client";

import Link from "@/components/NavigationLink";
import type { Product } from "@/types";
import { discountPercent } from "@/types";
import { formatProductName } from "@/lib/product-name";
import { getProductCardImages } from "@/lib/product-card-media";
import ProductPrice from "./ProductPrice";
import ProductCardPhotos from "./ProductCardPhotos";
import AddToCartButton from "./AddToCartButton";
import styles from "./ProductListing.module.css";

interface ProductCardProps {
  product: Product & { subject?: string };
  categoryLabel?: string;
  imageSizes?: string;
  imageAlt?: string;
  priority?: boolean;
  placeholderLabel?: string;
  variant?: "default" | "listing";
}

export default function ProductCard({
  product,
  imageAlt = product.imageAlt,
  imageSizes = "(min-width:1800px) 419px, (min-width:1024px) calc(25vw - 31px), (min-width:768px) calc(33.333vw - 29.333px), (min-width:640px) calc(50vw - 34px), calc(50vw - 22px)",
  priority = false,
  placeholderLabel = "Image coming soon",
  variant = "default",
}: ProductCardProps) {
  const title = formatProductName(product.name, product.printName);
  const image = getProductCardImages(product.images)[0] || "";

  return (
    <article
      data-product-slug={product.slug}
      className={`product-card group grid h-full min-w-0 grid-cols-1 grid-rows-[auto_1fr_auto] sm:grid-rows-[auto_1fr] ${variant === "listing" ? styles.card : ""}`}
    >
      <ProductCardPhotos
        key={`${product.slug}:${image}`}
        product={product}
        title={title}
        src={image}
        imageSizes={imageSizes}
        imageAlt={imageAlt}
        priority={priority}
        discount={discountPercent(product)}
        placeholderLabel={placeholderLabel}
        variant={variant}
      />
      <div className="col-start-1 row-start-2 min-w-0 pt-2">
        <Link
          href={`/products/${product.slug}`}
          className="block focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-carbon"
        >
          <h3
            className={`break-words hover:underline hover:underline-offset-4 ${variant === "listing" ? styles.cardTitle : "text-base font-medium leading-normal text-[#161616]"}`}
          >
            {title}
          </h3>
        </Link>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <ProductPrice
            price={product.price}
            mrp={product.mrp}
            variant={variant === "listing" ? "listing" : "card"}
          />
        </div>
      </div>
      <div className="product-card-cart z-10 col-start-1 row-start-3 mt-3 self-end sm:row-start-1 sm:mx-3 sm:mb-4 sm:mt-0">
        <AddToCartButton product={product} variant="card" />
      </div>
    </article>
  );
}
