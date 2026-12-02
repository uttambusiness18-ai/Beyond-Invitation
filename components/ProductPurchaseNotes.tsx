import { Gem, Headset, Info } from "lucide-react";
import styles from "./ProductPurchaseNotes.module.css";

function RatingIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={styles.icon}
    >
      <path
        d="m24 3 6.1 12.4 13.7 2-9.9 9.6 2.3 13.6L24 34.2l-12.2 6.4 2.3-13.6-9.9-9.6 13.7-2L24 3Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <text
        x="24"
        y="27"
        textAnchor="middle"
        fill="currentColor"
        fontSize="13"
        fontWeight="500"
        fontFamily="Arial, sans-serif"
      >
        A+
      </text>
    </svg>
  );
}

export default function ProductPurchaseNotes({
  showPrinting,
}: {
  showPrinting: boolean;
}) {
  return (
    <div className={styles.root} data-no-text-motion>
      <ul className={styles.trustRow} aria-label="Shopping with Beyond Invitation">
        <li className={styles.trustItem}>
          <Gem className={styles.icon} strokeWidth={1} aria-hidden="true" />
          <span className={styles.label}>PREMIUM<br />QUALITY</span>
        </li>
        <li className={styles.trustItem}>
          <RatingIcon />
          <span className={styles.label}>A+<br />RATING</span>
        </li>
        <li className={styles.trustItem}>
          <Headset className={styles.icon} strokeWidth={1} aria-hidden="true" />
          <span className={styles.label}>CUSTOMER<br />SUPPORT</span>
        </li>
      </ul>
      {showPrinting && (
        <p className={styles.printingNote}>
          <Info className={styles.infoIcon} size={16} strokeWidth={1.8} aria-hidden="true" />
          <span>Printing services available on request. Our team will coordinate post-order. Delivery timelines may extend slightly for printed items.</span>
        </p>
      )}
    </div>
  );
}
