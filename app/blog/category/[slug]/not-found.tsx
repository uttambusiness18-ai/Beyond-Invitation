import Link from "next/link";
import styles from "@/components/blog/Blog.module.css";

export default function CategoryNotFound() {
  return (
    <div className={`${styles.page} ${styles.empty}`}>
      <h1>This category isn’t here.</h1>
      <p>Explore our blog categories to find your next story.</p>
      <Link href="/blog" className={styles.secondaryButton}>
        All categories
      </Link>
    </div>
  );
}
