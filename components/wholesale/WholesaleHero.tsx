import CloudinaryImage from "@/components/CloudinaryImage";
import Link from "@/components/NavigationLink";
import {
  WHOLESALE_ENQUIRY_URL,
  WHOLESALE_IMAGE,
} from "@/lib/wholesale-content";
import styles from "./WholesaleHero.module.css";

export default function WholesaleHero() {
  return (
    <section className={styles.hero} aria-labelledby="wholesale-hero-heading">
      <div className={styles.media}>
        <CloudinaryImage
          src={WHOLESALE_IMAGE.url}
          alt={WHOLESALE_IMAGE.alt}
          fill
          priority
          sizes="100vw"
          quality={90}
          className={styles.image}
        />
      </div>

      <div className={styles.inner}>
        <div className={styles.content}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">Wholesale &amp; Trade</li>
            </ol>
          </nav>
          <h1 id="wholesale-hero-heading" className={styles.heading}>
            Wholesale Wedding Cards
          </h1>
          <p className={styles.subtitle}>
            Become a trade partner with Beyond Invitation.
          </p>
          <p className={styles.description}>
            Made in Kolkata for wholesalers, dealers and retail businesses.
          </p>
          <div className={styles.actions}>
            <a
              href={WHOLESALE_ENQUIRY_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Enquire Now (opens in a new tab)"
              className={styles.primaryAction}
            >
              Enquire Now
            </a>
            <Link href="/catalog" className={styles.secondaryAction}>
              View Catalogue
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
