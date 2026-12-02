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
        product={cardProduct}
        categoryLabel={product.itemGroup}
        priority={priority}
        imageAlt={product.imageAlt}
        placeholderLabel="Photo on request"
        imageSizes="(min-width:1800px) 363px, (min-width:1024px) calc(25vw - 87px), (min-width:768px) calc(33.333vw - 29.333px), (min-width:640px) calc(50vw - 34px), calc(50vw - 22px)"
      />
    </div>
  );
}
