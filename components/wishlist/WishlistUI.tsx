import styles from "./Wishlist.module.css";
import { Button } from "@/components/ui/button";

export const focusClass =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-offset-2";
export const primaryClass = `inline-flex items-center justify-center rounded-full bg-carbon px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-carbon-dark motion-reduce:transition-none ${focusClass}`;
export const secondaryClass = `inline-flex items-center justify-center gap-2 rounded-full border border-carbon/20 px-6 py-3 text-base font-semibold text-carbon transition-colors hover:bg-paper disabled:opacity-50 motion-reduce:transition-none ${focusClass}`;
export const gridClass = styles.grid;
export const contentClass = styles.content;

export function WishlistHeader({ shared = false }: { shared?: boolean }) {
  const title = shared ? "Shared Wishlist" : "Wishlist";
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>
        {title.split(" ").map((word, index) => (
          <span key={word} data-motion="heading-word" className="inline-block">
            {index > 0 ? "\u00a0" : ""}
            {word}
          </span>
        ))}
      </h1>
      <p className={styles.subtitle}>
        {shared
          ? "Discover these favorite products"
          : "Save your favorite products for later"}
      </p>
    </header>
  );
}

export function WishlistError({
  message,
  onRetry,
  disabled = false,
  alert = true,
}: {
  message: string;
  onRetry: () => void;
  disabled?: boolean;
  alert?: boolean;
}) {
  return (
    <div
      role={alert ? "alert" : undefined}
      className="rounded-2xl border border-maroon/20 bg-white p-6"
    >
      <p className="text-base text-maroon">{message}</p>
      <Button
        type="button"
        onPress={onRetry}
        isDisabled={disabled}
        className={`mt-4 ${secondaryClass}`}
      >
        Try again
      </Button>
    </div>
  );
}
