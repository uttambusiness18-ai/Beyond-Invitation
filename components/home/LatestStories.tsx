import Link from "next/link";
import { getLatestPublishedBlogs } from "@/lib/blog-server";
import LatestStoriesCarousel from "./LatestStoriesCarousel";
import styles from "./LatestStories.module.css";

export function LatestStoriesSkeleton() {
  return (
    <div className={styles.section} aria-busy="true">
      <span className="sr-only" role="status">
        Loading latest stories
      </span>
      <div className={styles.container} aria-hidden="true">
        <div className={styles.skeletonTitle} />
        <div className={styles.carousel}>
          <div className={styles.skeletonTrack}>
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className={styles.skeletonCard} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function LatestStories() {
  try {
    const posts = await getLatestPublishedBlogs();
    if (!posts.length) return null;
    return <LatestStoriesCarousel posts={posts} />;
  } catch {
    return (
      <section
        className={styles.section}
        aria-labelledby="latest-stories-heading"
      >
        <div className={styles.container}>
          <h2 id="latest-stories-heading" className={styles.title}>
            Latest Stories
          </h2>
          <p className={styles.unavailable}>
            Our latest stories are temporarily unavailable.{" "}
            <Link href="/blog">Explore our blog</Link>
          </p>
        </div>
      </section>
    );
  }
}
