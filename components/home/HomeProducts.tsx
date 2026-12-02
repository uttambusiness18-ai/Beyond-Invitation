import { fetchErpProductsBySlugs, fetchErpProductPage } from "@/lib/catalog";
import { fetchItemCategoryProductPage } from "@/lib/catalog-item-category";
import { catalogueErrorMessage } from "@/lib/catalog-errors";
import { PRODUCTS_PER_PAGE } from "@/lib/product-page";
import { getSiteUrl } from "@/lib/site-config";
import { getPublicProductImageUrls } from "@/lib/seo-images";
import { formatProductName } from "@/lib/product-name";
import { getProductCardImages } from "@/lib/product-card-media";
import { ProductSection } from "@/components/ProductGrid";
import InvitationSteps from "./InvitationSteps";
import SaleCollection, { selectSaleProducts } from "./SaleCollection";
import GrandCelebrations, { type CelebrationImage } from "./GrandCelebrations";
import JsonLd from "@/components/seo/JsonLd";

const TRENDY_PRODUCT_SLUGS = [
  "1308",
  "1320",
  "1901",
  "1902",
  "1903",
  "1904",
  "1905",
  "1906",
];

// Curated catalogue photos: a higher-priced wedding card and an open gift box.
const PREMIUM_CARD_SLUG = "ac-589-aakarshak";
const LUXURY_BOX_SLUG = "nice-001";

function GrandCelebrationsSkeleton() {
  return (
    <div aria-hidden="true" className="bg-white pb-14 pt-3 sm:pb-16">
      <div className="mx-auto max-w-[1800px] px-5 sm:px-8 lg:px-[60px]">
        <div className="mb-8 h-10 w-[520px] max-w-full rounded bg-neutral-100 motion-safe:animate-pulse sm:mb-12" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="aspect-[9/8] bg-[#f5e5d0] motion-safe:animate-pulse" />
          <div className="aspect-[9/8] bg-[#f5e5d0] motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function ProductSectionSkeleton({
  count = PRODUCTS_PER_PAGE,
}: {
  count?: number;
}) {
  return (
    <div aria-hidden="true" className="bg-white py-14 md:py-20">
      <div className="mx-auto max-w-[1800px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 motion-safe:animate-pulse md:mb-10">
          <div className="mb-2 h-5 w-40 rounded bg-neutral-100" />
          <div className="h-9 w-64 max-w-full rounded bg-neutral-100 md:h-10" />
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-8 motion-safe:animate-pulse sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: count }, (_, index) => (
            <div key={index} className="min-w-0">
              <div className="aspect-square bg-neutral-100" />
              <div className="space-y-2.5 pt-4">
                <div className="h-4 w-4/5 rounded bg-neutral-100" />
                <div className="h-5 w-1/2 rounded bg-neutral-100" />
              </div>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-8 h-12 w-40 rounded-full bg-stone-100 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

/** Reserve the steps without repeating their text in streamed HTML. */
function InvitationStepsSkeleton() {
  return (
    <div aria-hidden="true" className="bg-white px-4 pb-[26px] pt-2 sm:px-8">
      <div className="mx-auto max-w-[1600px] motion-safe:animate-pulse">
        <div className="mx-auto h-11 w-[520px] max-w-full rounded bg-neutral-100" />
        <div className="mx-auto mt-3 h-[22px] w-96 max-w-full rounded bg-neutral-100" />
        <div className="mt-12 grid grid-cols-5 sm:mt-[74px]">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex flex-col items-center px-1">
              <div className="h-12 w-12 rounded-full bg-neutral-100 min-[400px]:h-14 min-[400px]:w-14 sm:h-[84px] sm:w-[84px] lg:h-[100px] lg:w-[100px]" />
              <div className="mt-4 h-6 w-32 max-w-full rounded bg-neutral-100" />
            </div>
          ))}
        </div>
        <div className="mx-auto mt-8 h-10 w-24 rounded bg-neutral-100" />
        <div className="mt-[15px] h-[106px] rounded-lg border border-[#ecd5bd] bg-[#fcf8f4]" />
      </div>
    </div>
  );
}

/** The fallback and resolved content both occur in raw streamed HTML. Keep
 * placeholder text out of that document while retaining the loading geometry. */
export function HomeProductsSkeleton() {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Loading products
      </p>
      <ProductSectionSkeleton count={4} />
      <GrandCelebrationsSkeleton />
      <ProductSectionSkeleton count={TRENDY_PRODUCT_SLUGS.length} />
      <InvitationStepsSkeleton />
      <ProductSectionSkeleton />
    </div>
  );
}

function CollectionUnavailable({ title }: { title: string }) {
  return (
    <section className="mx-auto max-w-[1800px] px-4 py-16 sm:px-6 lg:px-8">
      <div
        role="status"
        className="rounded-3xl border border-gold/20 bg-white p-6 text-ink"
      >
        <h2 className="font-serif text-3xl">{title}</h2>
        <p className="mt-3 text-base text-ink-mid">
          This collection is temporarily unavailable. Please try again shortly.
        </p>
        {/* A document reload retries failed server reads on this same route. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          className="mt-4 inline-block text-base font-semibold text-maroon underline underline-offset-4"
        >
          Try again
        </a>
      </div>
    </section>
  );
}

/** Fetch the curated tiles with Trendy so the new section adds no catalogue round trip. */
export default async function HomeProducts({
  description,
}: {
  description: string;
}) {
  const results = await Promise.allSettled([
    fetchItemCategoryProductPage("Wedding Box"),
    fetchErpProductPage(0, true),
    fetchErpProductsBySlugs([
      ...TRENDY_PRODUCT_SLUGS,
      PREMIUM_CARD_SLUG,
      LUXURY_BOX_SLUG,
    ]),
  ]);
  const labels = [
    "Premium Invitations",
    "Sale Collection",
    "Curated collections",
  ];
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.warn(
        `Homepage ${labels[index]} unavailable:`,
        catalogueErrorMessage(result.reason),
      );
    }
  });
  const weddingBoxesPage =
    results[0].status === "fulfilled" ? results[0].value : null;
  const pricedPage =
    results[1].status === "fulfilled" ? results[1].value : null;
  const curatedProducts =
    results[2].status === "fulfilled" ? results[2].value : null;
  const trendyProducts =
    curatedProducts?.filter((product) =>
      TRENDY_PRODUCT_SLUGS.includes(product.slug),
    ) ?? null;

  function celebrationImage(
    slug: string,
    galleryIndex: number,
  ): CelebrationImage | null {
    const product = curatedProducts?.find((item) => item.slug === slug);
    if (!product) return null;
    const images = getProductCardImages(product.images);
    const src = images[galleryIndex] || images[0];
    return src
      ? { src, alt: formatProductName(product.name, product.printName), slug }
      : null;
  }

  if (!weddingBoxesPage && !pricedPage && !trendyProducts) {
    return (
      <>
        <CollectionUnavailable title="Products could not be loaded" />
        <InvitationSteps />
      </>
    );
  }

  const saleProducts = selectSaleProducts(pricedPage?.products ?? []);
  const featuredProducts = Array.from(
    new Map(
      [
        ...saleProducts,
        ...(trendyProducts ?? []),
        ...(curatedProducts?.filter((product) =>
          [PREMIUM_CARD_SLUG, LUXURY_BOX_SLUG].includes(product.slug),
        ) ?? []),
        ...(weddingBoxesPage?.products ?? []),
      ].map((product) => [product.slug, product]),
    ).values(),
  );
  const siteUrl = getSiteUrl();
  const productListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Featured wedding cards and invitation stationery",
    itemListElement: featuredProducts.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: formatProductName(product.name, product.printName),
      description: product.description || description,
      url: `${siteUrl}/products/${product.slug}`,
      image: getPublicProductImageUrls(product.images)[0],
    })),
  };

  return (
    <>
      {featuredProducts.length > 0 ? <JsonLd data={productListJsonLd} /> : null}
      {pricedPage ? (
        <SaleCollection products={saleProducts} />
      ) : (
        <CollectionUnavailable title="Sale Collection" />
      )}
      <GrandCelebrations
        invitation={celebrationImage(PREMIUM_CARD_SLUG, 1)}
        box={celebrationImage(LUXURY_BOX_SLUG, 2)}
      />
      {trendyProducts ? (
        <ProductSection
          label="Fresh from our catalogue"
          title="Trendy Collection"
          products={trendyProducts}
          nextOffset={null}
          viewAllHref="/catalog"
          viewAllText="View All Products"
        />
      ) : (
        <CollectionUnavailable title="Trendy Collection" />
      )}
      <InvitationSteps />
      {weddingBoxesPage ? (
        <ProductSection
          label="Exclusive & elegant"
          title="Premium Invitations"
          products={weddingBoxesPage.products}
          nextOffset={weddingBoxesPage.nextOffset}
          total={weddingBoxesPage.total}
          collection="wedding-boxes"
          viewAllHref="/wedding-boxes"
          viewAllText="View All Wedding Boxes"
        />
      ) : (
        <CollectionUnavailable title="Premium Invitations" />
      )}
    </>
  );
}
