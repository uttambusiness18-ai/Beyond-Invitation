import Link from "next/link";
import { fetchCatalogProductPage } from "@/lib/catalog-browse";
import { catalogueErrorMessage } from "@/lib/catalog-errors";
import { getProductCardImages } from "@/lib/product-card-media";
import { formatProductName } from "@/lib/product-name";
import { isPotliBagProduct } from "@/lib/product-quantity";
import PotliBagsCarousel, { type PotliProduct } from "./PotliBagsCarousel";
import styles from "./PotliBags.module.css";

export function PotliBagsSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span className="sr-only" role="status">
        Loading Potli Bags
      </span>
      <div className={styles.skeletonHeading} aria-hidden="true" />
      <div className={styles.skeletonTrack} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((item) => (
          <div key={item} />
        ))}
      </div>
    </div>
  );
}

export default async function PotliBags() {
  let products: PotliProduct[] = [];
  let unavailable = false;
  try {
    const page = await fetchCatalogProductPage({ subjects: ["potli bags"] });
    products = page.products.filter(isPotliBagProduct).flatMap((product) => {
      const image = getProductCardImages(product.images)[0];
      return image
        ? [
            {
              slug: product.slug,
              name: formatProductName(product.name, product.printName),
              image,
              imageAlt:
                product.imageAlt ||
                formatProductName(product.name, product.printName),
            },
          ]
        : [];
    });
  } catch (error) {
    unavailable = true;
    console.warn(
      "Homepage Potli Bags unavailable:",
      catalogueErrorMessage(error),
    );
  }

  if (products.length) return <PotliBagsCarousel products={products} />;

  return (
    <section className={styles.section} aria-labelledby="potli-bags-heading">
      <h2 id="potli-bags-heading" className={styles.title}>
        Explore our Potli Bags
      </h2>
      <p className={styles.empty}>
        {unavailable
          ? "Our Potli Bags are temporarily unavailable. Please check back shortly."
          : "More Potli Bags are on their way. Check back soon."}
      </p>
      <Link href="/potli-bags" className={styles.collectionLink}>
        View all Potli Bags
      </Link>
    </section>
  );
}
