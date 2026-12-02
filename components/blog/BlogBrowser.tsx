import Link from "next/link";
import { BLOG_CATEGORIES, blogCategoryPath, type BlogCategory } from "@/lib/blog";
import BlogImage from "./BlogImage";
import styles from "./Blog.module.css";

const categoryImages: Record<BlogCategory, string> = {
  "Wedding inspiration": "/blog/categories/wedding-inspiration.webp",
  "Invitation guides": "/collections/cat1.png",
  "Traditions & celebrations": "/blog/categories/traditions-celebrations.webp",
  "Behind the craft": "/blog/categories/behind-the-craft.webp",
};

export default function BlogBrowser() {
  return (
    <section className={styles.categoryIntro} aria-labelledby="blog-heading">
      <h1 id="blog-heading">Explore Our Latest Wedding Blogs</h1>
      <nav className={styles.categoryGrid} aria-label="Blog categories">
        {BLOG_CATEGORIES.map((category, index) => (
          <Link
            key={category}
            href={blogCategoryPath(category)}
            className={styles.categoryTile}
          >
            <BlogImage src={categoryImages[category]} alt="" priority={index < 2} />
            <span className={styles.categoryTitle}>{category}</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
