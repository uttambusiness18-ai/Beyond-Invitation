"use client";

import ProductCard from "@/components/ProductCard";
import type { Product } from "@/types";
import type { BrowserProduct } from "@/lib/wedding-cards";

export default function WeddingCardTile({
  product,
  priority = false,
}: {
  product: BrowserProduct;
  priority?: boolean;
}) {
  const cardProduct: Product & { subject: string; minOrderQty: number | null } = {
    slug: product.slug,
    name: product.name.trim() || product.designNo,
    price: product.price,
    mrp: product.mrp,
    images: product.image ? [product.image] : [],
    itemCode: product.designNo,
    printName: product.printName,
    itemGroup: product.itemGroup,
    subject: product.subject,
    minOrderQty: product.minOrderQty,
    category: "wedding",
    emoji: "",
    description: "",
  };

  return (
    <div data-card={product.slug} data-flip-id={product.slug} className="h-full min-w-0">
      <ProductCard
        variant="listing"
        product={cardProduct}
        categoryLabel={product.itemGroup}
        priority={priority}
        imageAlt={product.imageAlt}
        placeholderLabel="Photo on request"
        imageSizes="(min-width: 1560px) 352px, (min-width: 1024px) calc(25vw - 37.5px), (min-width: 768px) calc(33.333vw - 32px), (min-width: 640px) calc(50vw - 31px), calc(50vw - 22px)"
      />
    </div>
  );
}
