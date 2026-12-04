"use client";

import type { ImageLoaderProps, ImageProps } from "next/image";
import ProductImage from "./ProductImage";

function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  return src.replace(
    "/image/upload/",
    `/image/upload/c_limit,w_${width},q_${quality ?? 75},f_auto/`,
  );
}

/** Serve Cloudinary artwork without depending on the hosted Next image optimizer. */
export default function CloudinaryImage({
  alt,
  ...props
}: Omit<ImageProps, "loader" | "src"> & { src: string }) {
  // Reuse the original-image fallback if a Cloudinary transformation is unavailable.
  return <ProductImage {...props} alt={alt} loader={cloudinaryLoader} />;
}
