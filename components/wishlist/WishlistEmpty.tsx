import styles from "./Wishlist.module.css";

export default function WishlistEmpty({ shared = false }: { shared?: boolean }) {
  return (
    <p data-motion="empty" className={styles.empty} role="status">
      {shared ? "This shared wishlist is empty." : "Your Wishlist is empty."}
    </p>
  );
}
