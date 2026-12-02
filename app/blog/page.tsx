import type { Metadata } from "next";
import BlogBrowser from "@/components/blog/BlogBrowser";
import styles from "@/components/blog/Blog.module.css";

export const metadata: Metadata = {
  title: "The Journal — Wedding Inspiration & Invitation Guides",
  description:
    "Thoughtful ideas for meaningful celebrations. Explore wedding inspiration, invitation guides, traditions and the craft behind Beyond Invitation.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "The Beyond Invitation Journal",
    description: "Stories, ideas and details for a beautiful beginning.",
    url: "/blog",
    type: "website",
  },
};

export default function BlogPage() {
  return (
    <div className={`${styles.page} ${styles.landingPage}`}>
      <div className={styles.landingContainer}>
        <BlogBrowser />
      </div>
    </div>
  );
}
