import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogCategoryFromSlug, blogCategoryPath } from "@/lib/blog";
import { getPublishedBlogs } from "@/lib/blog-server";
import BlogCard from "@/components/blog/BlogCard";
import styles from "@/components/blog/Blog.module.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = blogCategoryFromSlug((await params).slug);
  if (!category)
    return { title: "Category not found", robots: { index: false } };
  const description = `Explore ${category.toLowerCase()} stories, ideas and advice from Beyond Invitation.`;
  return {
    title: `${category} Blogs`,
    description,
    alternates: { canonical: blogCategoryPath(category) },
    openGraph: {
      title: `${category} | Beyond Invitation`,
      description,
      url: blogCategoryPath(category),
      type: "website",
    },
  };
}

export default async function BlogCategoryPage({ params }: Props) {
  const category = blogCategoryFromSlug((await params).slug);
  if (!category) notFound();
  const posts = await getPublishedBlogs(category);

  return (
    <div className={`${styles.page} ${styles.landingPage}`}>
      <div className={styles.landingContainer}>
        <header className={styles.categoryPageHeader}>
          <Link href="/blog">All categories</Link>
          <h1>{category}</h1>
        </header>
        {posts.length ? (
          <section
            className={styles.categoryPostsGrid}
            aria-label={`${category} blogs`}
          >
            {posts.map((post, index) => (
              <BlogCard key={post.id} post={post} priority={index < 3} />
            ))}
          </section>
        ) : (
          <div className={styles.empty}>
            <h2>Stories are on their way.</h2>
            <p>
              We haven’t published any stories in this category yet. Explore
              another category for more inspiration.
            </p>
            <Link href="/blog" className={styles.secondaryButton}>
              Explore all categories
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
