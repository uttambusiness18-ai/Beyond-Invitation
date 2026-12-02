"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import BlogImage from "@/components/blog/BlogImage";
import type { BlogSummary } from "@/lib/blog";
import styles from "./LatestStories.module.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export default function LatestStoriesCarousel({
  posts,
}: {
  posts: BlogSummary[];
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(posts.length > 1);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    let frame = 0;

    function updateControls() {
      if (!viewport) return;
      setCanGoBack(viewport.scrollLeft > 1);
      setCanGoForward(
        viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1,
      );
    }

    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateControls);
    }

    updateControls();
    viewport.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(updateControls);
    observer.observe(viewport);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [posts.length]);

  function scrollTo(left: number) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollTo({
      left: Math.max(
        0,
        Math.min(left, viewport.scrollWidth - viewport.clientWidth),
      ),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  function move(direction: -1 | 1) {
    const viewport = viewportRef.current;
    const first = viewport?.children[0] as HTMLElement | undefined;
    const second = viewport?.children[1] as HTMLElement | undefined;
    if (!viewport || !first) return;
    const distance = second
      ? second.offsetLeft - first.offsetLeft
      : first.offsetWidth;
    scrollTo(viewport.scrollLeft + direction * distance);
  }

  return (
    <section
      className={styles.section}
      aria-labelledby="latest-stories-heading"
      aria-roledescription="carousel"
    >
      <div className={styles.container}>
        <h2 id="latest-stories-heading" className={styles.title}>
          Latest Stories
        </h2>
        <div className={styles.carousel}>
          <div
            id="latest-stories-carousel"
            ref={viewportRef}
            className={styles.viewport}
            role="group"
            aria-label="Latest blog stories. Use the left and right arrow keys to browse."
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                move(event.key === "ArrowLeft" ? -1 : 1);
              } else if (event.key === "Home" || event.key === "End") {
                event.preventDefault();
                scrollTo(
                  event.key === "Home" ? 0 : event.currentTarget.scrollWidth,
                );
              }
            }}
          >
            {posts.map((post) => (
              <article key={post.id} className={styles.slide}>
                <Link
                  href={`/blog/${post.slug}`}
                  className={styles.card}
                  aria-label={`Read ${post.title}`}
                  draggable={false}
                  onFocus={(event) => {
                    const viewport = viewportRef.current;
                    const slide = event.currentTarget.parentElement;
                    if (!viewport || !slide) return;
                    if (slide.offsetLeft < viewport.scrollLeft) {
                      scrollTo(slide.offsetLeft);
                    } else if (
                      slide.offsetLeft + slide.offsetWidth >
                      viewport.scrollLeft + viewport.clientWidth
                    ) {
                      scrollTo(slide.offsetLeft);
                    }
                  }}
                >
                  <div className={styles.image}>
                    <BlogImage
                      src={post.cover_image}
                      alt={post.cover_alt || post.title}
                    />
                  </div>
                  <div className={styles.content}>
                    <h3>{post.title}</h3>
                    <div className={styles.meta}>
                      <span>{post.author}</span>
                      {post.published_at && (
                        <time dateTime={post.published_at}>
                          {dateFormat.format(new Date(post.published_at))}
                        </time>
                      )}
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
          {posts.length > 1 && (
            <>
              <button
                type="button"
                className={`${styles.arrow} ${styles.previous}`}
                aria-label="Previous stories"
                aria-controls="latest-stories-carousel"
                disabled={!canGoBack}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.arrow} ${styles.next}`}
                aria-label="Next stories"
                aria-controls="latest-stories-carousel"
                disabled={!canGoForward}
                onClick={() => move(1)}
              >
                <ChevronRight size={22} strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
