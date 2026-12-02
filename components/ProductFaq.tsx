import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { PRODUCT_FAQS, type ProductFaqItem } from "@/lib/product-faqs";
import styles from "./ProductFaq.module.css";

/** Native disclosures remain usable before hydration and with JavaScript off. */
export default function ProductFaq({
  items = PRODUCT_FAQS,
  title = "FAQs",
  className = "",
}: {
  items?: readonly ProductFaqItem[];
  title?: string;
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <section
      data-product-faq
      data-no-text-motion
      aria-label={title}
      className={`${styles.section} ${className}`}
    >
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.questions}>
        {items.map(({ question, answer, links }) => (
          <details key={question} className={styles.item}>
            <summary className={styles.question}>
              <h3>{question}</h3>
              <ChevronDown
                className={styles.chevron}
                size={20}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </summary>
            <div className={styles.answer}>
              <p>{answer}</p>
              {links?.length ? (
                <div className={styles.links}>
                  {links.map(({ href, label }) => (
                    <Link key={`${href}:${label}`} href={href}>
                      {label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
