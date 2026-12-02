import Link from "@/components/NavigationLink";
import {
  WHOLESALE_COLLECTIONS,
  WHOLESALE_ENQUIRY_URL,
  WHOLESALE_FAQS,
} from "@/lib/wholesale-content";
import styles from "./WholesaleGuide.module.css";

export default function WholesaleGuide() {
  return (
    <section
      className={styles.section}
      aria-labelledby="wholesale-guide-heading"
    >
      <div className={styles.inner}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>For your business</p>
          <h2 id="wholesale-guide-heading" className={styles.heading}>
            Wedding card wholesale, direct from our Kolkata manufacturer
          </h2>
          <p className={styles.description}>
            Beyond Invitation is a brand of Bharat Agency Wedding Cards Pvt.
            Ltd., bringing 65+ years of experience to wedding invitations. Our
            wholesale and trade enquiries are for dealers, retailers and
            resellers looking to source wedding cards and invitation boxes for
            their customers.
          </p>
          <p className={styles.description}>
            Explore the designs, shortlist product codes and quantities, and{" "}
            <a
              href={WHOLESALE_ENQUIRY_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Request a wholesale quote (opens in a new tab)"
            >
              request a wholesale quote
            </a>
            . You can also request a chargeable sample kit or{" "}
            <Link href="/visit-us">visit our Kolkata showroom</Link> to discuss
            your requirements.
          </p>
        </div>

        <div className={styles.collections}>
          <h3>Explore designs for your customers</h3>
          <ul>
            {WHOLESALE_COLLECTIONS.map(({ label, href }) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.faqs} aria-labelledby="wholesale-faq-heading">
          <h2 id="wholesale-faq-heading" className={styles.heading}>
            Wholesale &amp; trade questions
          </h2>
          {WHOLESALE_FAQS.map(({ question, answer }) => (
            <details key={question} className={styles.question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
