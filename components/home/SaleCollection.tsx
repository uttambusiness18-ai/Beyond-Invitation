import Link from "@/components/NavigationLink";
import ProductCardPhotos from "@/components/ProductCardPhotos";
import ProductPrice from "@/components/ProductPrice";
import { getProductCardImages } from "@/lib/product-card-media";
import { formatProductName } from "@/lib/product-name";
import { discountPercent, type Product } from "@/types";

export function selectSaleProducts(products: Product[]) {
  return products
    .filter(
      (product) =>
        Number.isFinite(product.price) &&
        Number.isFinite(product.mrp) &&
        product.price > 0 &&
        product.mrp > product.price,
    )
    .slice(0, 4);
}

export default function SaleCollection({ products }: { products: Product[] }) {
  const saleProducts = selectSaleProducts(products);

  return (
    <section
      aria-labelledby="sale-collection-heading"
      className="bg-white py-12 sm:py-14"
    >
      <div className="mx-auto max-w-[1800px] px-5 sm:px-8 lg:px-[60px]">
        <h2
          id="sale-collection-heading"
          className="mb-8 text-[1.875rem] font-semibold leading-tight tracking-[0.035em] text-[#171717] sm:mb-9 sm:text-[2.125rem]"
        >
          Sale Collection
        </h2>

        {saleProducts.length ? (
          <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-7 lg:grid-cols-4 lg:gap-x-8">
            {saleProducts.map((product) => {
              const title = formatProductName(product.name, product.printName);
              const image = getProductCardImages(product.images)[0] || "";
              const discount = discountPercent(product);

              return (
                <article
                  key={product.slug}
                  data-product-slug={product.slug}
                  className="min-w-0"
                >
                  <div className="relative">
                    <ProductCardPhotos
                      key={`${product.slug}:${image}`}
                      product={product}
                      title={title}
                      src={image}
                      imageAlt={product.imageAlt}
                      imageSizes="(min-width: 1800px) 396px, (min-width: 1024px) calc(25vw - 54px), (min-width: 640px) calc(50vw - 46px), calc(50vw - 28px)"
                      priority={false}
                      discount={0}
                      placeholderLabel="Image coming soon"
                    />
                    {discount > 0 && (
                      <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-[3px] bg-[#dc260c] px-2.5 py-2 text-xs font-semibold leading-none text-white sm:left-2.5 sm:top-2.5 sm:px-3 sm:py-2.5">
                        <span className="sr-only">Discount: </span>−{discount}%
                      </span>
                    )}
                    <span className="pointer-events-none absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#dc260c] text-xs font-semibold uppercase text-white sm:right-2.5 sm:top-2.5 sm:h-[60px] sm:w-[60px]">
                      Sale
                    </span>
                  </div>

                  <div className="px-1.5 pt-2.5 sm:px-2.5">
                    <h3 className="text-base font-semibold leading-[1.3] tracking-[0.025em] text-[#171717] sm:text-lg">
                      <Link
                        href={`/products/${product.slug}`}
                        className="hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#830707]"
                      >
                        {title}
                      </Link>
                    </h3>
                    <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 [&>del]:text-[#777] [&>del]:decoration-current [&>span]:text-sm [&>span]:font-normal [&>span]:text-[#dc260c]">
                      <ProductPrice
                        price={product.price}
                        mrp={product.mrp}
                        variant="card"
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-base text-neutral-600">
            New sale offers are on their way. Explore our wedding-card
            collection in the meantime.
          </p>
        )}

        <div className="mt-12 text-center sm:mt-16 lg:mt-20">
          <Link
            href="/collections/wedding"
            aria-label="View all wedding cards"
            className="inline-flex min-h-[54px] min-w-[140px] items-center justify-center rounded-[3px] bg-[#830707] px-8 py-4 text-sm font-semibold uppercase text-white transition-colors hover:bg-[#a41414] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#830707] motion-reduce:transition-none"
          >
            View All
          </Link>
        </div>
      </div>
    </section>
  );
}
