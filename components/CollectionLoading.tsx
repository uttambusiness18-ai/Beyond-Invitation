import styles from "@/components/ProductListing.module.css";

/** Shared native route fallback; it does not fetch products or mount images. */
export default function CollectionLoading({ label = "Loading collection" }: { label?: string }) {
  return (
    <section
      className={`${styles.container} min-h-[70vh]`}
      role="status"
      aria-busy="true"
      data-no-text-motion
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className={styles.header}>
          <div className="h-8 w-56 max-w-full bg-neutral-100" />
        </div>
        <div className="mb-8 flex items-center justify-between gap-4 sm:mb-11">
          <div className="h-11 w-72 max-w-[70%] bg-neutral-100" />
          <div className="h-3 w-20 bg-neutral-100" />
        </div>
        <div className={styles.grid}>
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} className="min-w-0 space-y-3">
              <div className="aspect-square bg-neutral-100" />
              <div className="h-4 w-4/5 bg-neutral-100" />
              <div className="h-4 w-2/5 bg-neutral-100" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
