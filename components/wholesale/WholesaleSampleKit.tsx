import { buildWhatsAppUrl } from "@/lib/contact";
import { CONTACT } from "@/lib/site-config";
import { WHOLESALE_ENQUIRY_URL } from "@/lib/wholesale-content";
import styles from "./WholesaleSampleKit.module.css";

const whatsappUrl = buildWhatsAppUrl(
  CONTACT.whatsappNumber,
  "Hello Beyond Invitation, I am interested in a sample kit for my business. Please share the details for wholesale and trade partners.",
);

export default function WholesaleSampleKit() {
  return (
    <section className={styles.section} aria-labelledby="sample-kit-heading">
      <div className={styles.inner}>
        <h2 id="sample-kit-heading" className={styles.heading}>
          Ready to stock up?
        </h2>
        <p className={styles.description}>
          Request your sample kit today.
          <br />
          Find the right designs for your business.
        </p>
        <div className={styles.actions}>
          <a
            href={WHOLESALE_ENQUIRY_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Sign up now (opens in a new tab)"
            className={styles.primaryAction}
          >
            Sign up now
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Talk to us on WhatsApp (opens in a new tab)"
            className={styles.secondaryAction}
          >
            Talk to us on WhatsApp
          </a>
        </div>
        <p className={styles.note}>Kits are chargeable and yours to keep.</p>
      </div>
    </section>
  );
}
