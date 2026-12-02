import Image from "next/image";
import Link from "@/components/NavigationLink";
import styles from "./WholesaleHero.module.css";

const HERO_IMAGE =
  "https://res.cloudinary.com/ezm1daef/image/upload/v1796213168/Elegant_Wedding_Invitation_Showcase.png";

export default function WholesaleHero() {
  return (
    <section className={styles.hero} aria-labelledby="wholesale-hero-heading">
      <div className={styles.media}>
        <Image
          src={HERO_IMAGE}
          alt="An assortment of floral and traditional Indian wedding invitations displayed with flowers and brass accents."
          fill
          priority
          sizes="100vw"
          quality={90}
          className={styles.image}
        />
      </div>

      <div className={styles.inner}>
        <div className={styles.content}>
          <h1 id="wholesale-hero-heading" className={styles.heading}>
            Become a Trade Partner
          </h1>
          <p className={styles.subtitle}>
            Bring Beyond Invitation to your customers.
          </p>
          <p className={styles.description}>
            For wholesalers, dealers and retail businesses.
          </p>
          <div className={styles.actions}>
            <a
              href="https://forms.gle/YrepqxRnTTM55Vzy7"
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
