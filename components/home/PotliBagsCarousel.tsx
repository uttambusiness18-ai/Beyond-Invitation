"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import styles from "./PotliBags.module.css";

export type PotliProduct = {
  slug: string;
  name: string;
  image: string;
  imageAlt: string;
};

export default function PotliBagsCarousel({
  products,
}: {
  products: PotliProduct[];
}) {
  const initialIndex = Math.min(2, products.length - 1);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(initialIndex);

  function goTo(index: number) {
    const viewport = viewportRef.current;
    const slide = viewport?.children[index] as HTMLElement | undefined;
    if (!viewport || !slide) return;
    viewport.scrollTo({
      left: slide.offsetLeft + slide.offsetWidth / 2 - viewport.clientWidth / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    let frame = 0;
    activeRef.current = Math.max(
      0,
      Math.min(activeRef.current, products.length - 1),
    );
    setActiveIndex(activeRef.current);

    function centerActiveSlide() {
      if (!viewport) return;
      const slide = viewport.children[activeRef.current] as
        | HTMLElement
        | undefined;
      if (slide)
        viewport.scrollTo({
          left:
            slide.offsetLeft + slide.offsetWidth / 2 - viewport.clientWidth / 2,
          behavior: "instant",
        });
    }

    function updateActiveSlide() {
      if (!viewport) return;
      const center = viewport.scrollLeft + viewport.clientWidth / 2;
      let nearest = 0;
      let distance = Infinity;
      Array.from(viewport.children).forEach((child, index) => {
        const slide = child as HTMLElement;
        const nextDistance = Math.abs(
          slide.offsetLeft + slide.offsetWidth / 2 - center,
        );
        if (nextDistance < distance) {
          nearest = index;
          distance = nextDistance;
        }
      });
      activeRef.current = nearest;
      setActiveIndex(nearest);
    }

    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateActiveSlide);
    }

    centerActiveSlide();
    viewport.addEventListener("scroll", onScroll, { passive: true });
    const resizeObserver = new ResizeObserver(centerActiveSlide);
    resizeObserver.observe(viewport);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", onScroll);
      resizeObserver.disconnect();
    };
  }, [products.length]);

  return (
    <section
      className={styles.section}
      aria-labelledby="potli-bags-heading"
      aria-roledescription="carousel"
    >
      <h2 id="potli-bags-heading" className={styles.title}>
        Explore our Potli Bags
      </h2>
      <div className={styles.carousel}>
        <div
          ref={viewportRef}
          id="potli-bags-carousel"
          className={styles.viewport}
          role="group"
          aria-label="Potli Bags products. Use the left and right arrow keys to browse."
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            goTo(
              Math.max(
                0,
                Math.min(
                  products.length - 1,
                  activeIndex + (event.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
          }}
        >
          {products.map((product, index) => (
            <div
              key={product.slug}
              className={styles.slide}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${products.length}`}
            >
              <Link
                href={`/products/${product.slug}`}
                className={`${styles.product} ${index === activeIndex ? styles.active : ""}`}
                aria-label={`View ${product.name}`}
                onFocus={() => goTo(index)}
                draggable={false}
              >
                {failedImages.includes(product.image) ? (
                  <span className={styles.imageFallback}>{product.name}</span>
                ) : (
                  <ProductImage
                    src={product.image}
                    alt={product.imageAlt}
                    fill
                    sizes="(max-width: 600px) 76vw, (max-width: 1000px) 38vw, (max-width: 1538px) 26vw, 400px"
                    className={styles.image}
                    quality={75}
                    storageTransform
                    loading="lazy"
                    draggable={false}
                    onError={() =>
                      setFailedImages((failed) => [...failed, product.image])
                    }
                  />
                )}
              </Link>
            </div>
          ))}
        </div>
        {products.length > 1 && (
          <>
            <button
              type="button"
              className={`${styles.arrow} ${styles.previous}`}
              aria-label="Previous Potli Bag"
              aria-controls="potli-bags-carousel"
              disabled={activeIndex === 0}
              onClick={() => goTo(activeIndex - 1)}
            >
              <ChevronLeft size={23} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${styles.arrow} ${styles.next}`}
              aria-label="Next Potli Bag"
              aria-controls="potli-bags-carousel"
              disabled={activeIndex === products.length - 1}
              onClick={() => goTo(activeIndex + 1)}
            >
              <ChevronRight size={23} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {products.length > 1 && (
        <div className={styles.dots} aria-label="Choose a Potli Bag">
          {products.map((product, index) => (
            <button
              key={product.slug}
              type="button"
              aria-label={`Show ${product.name}`}
              aria-current={index === activeIndex ? "true" : undefined}
              aria-controls="potli-bags-carousel"
              onClick={() => goTo(index)}
            />
          ))}
        </div>
      )}
      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {products[activeIndex]?.name}, {activeIndex + 1} of {products.length}
      </p>
      <Link href="/potli-bags" className={styles.collectionLink}>
        View all Potli Bags
      </Link>
    </section>
  );
}
