import styles from "./Wishlist.module.css";
import { contentClass, gridClass, WishlistHeader } from "./WishlistUI";

export default function WishlistSkeleton({ page = false }: { page?: boolean }) {
  const cards = (
    <div data-motion="skeleton">
      <p role="status" className="sr-only">Loading your wishlist…</p>
      <div className={gridClass} aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="min-w-0 motion-safe:animate-pulse">
            <div className="aspect-square bg-neutral-100" />
            <div className={styles.skeletonTitle} />
            <div className={styles.skeletonPrice} />
            <div className={styles.skeletonButton} />
          </div>
        ))}
      </div>
    </div>
  );
  return page ? (
    <main data-no-text-motion className="bg-white">
      <div className={contentClass}><WishlistHeader />{cards}</div>
    </main>
  ) : cards;
}
