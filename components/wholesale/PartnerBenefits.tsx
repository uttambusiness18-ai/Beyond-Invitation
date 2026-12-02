import { Award, Factory, Headset, Package, Store } from "lucide-react";
import styles from "./PartnerBenefits.module.css";

const benefits = [
  { title: "Real-Time Stock Check", icon: Store, tone: "sage" },
  { title: "Reliable Supply & Support", icon: Headset, tone: "sage" },
  { title: "600+ Products to Choose From", icon: Package, tone: "gold" },
  { title: "65+ Years of Experience", icon: Award, tone: "rose" },
  { title: "In-House Manufacturing", icon: Factory, tone: "sage" },
] as const;

export default function PartnerBenefits() {
  return (
    <section
      className={styles.section}
      aria-labelledby="partner-benefits-heading"
    >
      <header className={styles.header}>
        <h2 id="partner-benefits-heading" className={styles.heading}>
          Partner Benefits
        </h2>
        <p className={styles.subtitle}>Your growth. Our commitment.</p>
      </header>

      <ul className={styles.benefits}>
        {benefits.map(({ title, icon: Icon, tone }) => (
          <li key={title} className={styles.card}>
            <div className={`${styles.iconCircle} ${styles[tone]}`}>
              <Icon size={32} strokeWidth={1} aria-hidden="true" />
            </div>
            <h3 className={styles.cardTitle}>{title}</h3>
            <span className={styles.rule} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  );
}
