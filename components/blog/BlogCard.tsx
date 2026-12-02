import Link from "next/link";
import { blogDate, type BlogSummary } from "@/lib/blog";
import BlogImage from "./BlogImage";
import styles from "./BlogCard.module.css";

export default function BlogCard({
  post,
  priority = false,
}: {
  post: BlogSummary;
  priority?: boolean;
}) {
  return (
    <article className={styles.card}>
      <Link
        href={`/blog/${post.slug}`}
        className={styles.cardImage}
        tabIndex={-1}
        aria-hidden="true"
      >
        <BlogImage src={post.cover_image} alt="" priority={priority} />
      </Link>
      <div className={styles.cardBody}>
        <h2>
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h2>
        <time
          className={styles.date}
          dateTime={post.published_at || undefined}
        >
          {blogDate(post.published_at)}
        </time>
        <p>{post.excerpt}</p>
        <Link
          href={`/blog/${post.slug}`}
          className={styles.readMore}
          aria-label={`Read more: ${post.title}`}
        >
          Read more
        </Link>
      </div>
    </article>
  );
}
