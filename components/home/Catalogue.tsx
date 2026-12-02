import Link from "@/components/NavigationLink";
import { fetchCatalogueRangePreviews } from "@/lib/catalogue-range-products";
import { catalogueErrorMessage } from "@/lib/catalog-errors";
import ShopByPrice from "./ShopByPrice";

export function CatalogueSkeleton() {
  return (
    <div aria-busy="true" className="bg-white py-12 sm:py-16">
      <p role="status" className="sr-only">Loading price ranges</p>
      <div aria-hidden="true" className="mx-auto max-w-[1720px] px-5 sm:px-8 lg:px-[60px]">
        <div className="mb-8 h-10 w-60 rounded bg-neutral-100 motion-safe:animate-pulse sm:mb-12" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="aspect-[13/15] rounded-lg bg-[#f5e5d7] motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function Catalogue() {
  try {
    return <ShopByPrice previews={await fetchCatalogueRangePreviews()} />;
  } catch (error) {
    console.warn("Homepage price ranges unavailable:", catalogueErrorMessage(error));
    return (
      <section className="mx-auto max-w-[1720px] bg-white px-5 py-12 sm:px-8 sm:py-16 lg:px-[60px]">
        <h2 className="text-3xl font-semibold text-carbon">Shop by Price</h2>
        <p role="status" className="mt-5 text-ink-mid">Price ranges are temporarily unavailable.</p>
        <Link href="/wedding-cards" className="mt-4 inline-block font-medium text-maroon underline underline-offset-4">Browse wedding cards</Link>
      </section>
    );
  }
}
