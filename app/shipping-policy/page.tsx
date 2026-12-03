import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/components/siteConfig";
import { DEFAULT_OG_IMAGE, siteUrl } from "@/lib/site-config";
import styles from "@/components/policies/PolicyPage.module.css";

const title = `Shipping and Delivery Policy | ${BRAND}`;
const description =
  "Read Beyond Invitation’s shipping and delivery policy for orders within India and internationally, card preparation, printing timelines, dispatch days and delivery support.";
const images = [siteUrl(DEFAULT_OG_IMAGE)];

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/shipping-policy" },
  openGraph: {
    title,
    description,
    url: siteUrl("/shipping-policy"),
    siteName: BRAND,
    type: "website",
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function ShippingPolicyPage() {
  return (
    <div className={styles.page}>
      <article
        className={styles.article}
        aria-labelledby="shipping-policy-title"
      >
        <h1 id="shipping-policy-title">Shipping and Delivery Policy</h1>

        <section className={styles.section} aria-labelledby="shipping-time">
          <h2 id="shipping-time">Shipping Time</h2>
          <p>For our manufactured cards without printing:</p>
          <ul>
            <li>Preparation for dispatch usually takes 3–4 days.</li>
          </ul>
          <p>
            Courier transit time is additional and varies by destination. Please
            confirm the timing for your selected design, quantity and event date
            with our team before ordering.
          </p>

          <h3>If printing is required, additional time is needed:</h3>
          <ul>
            <li>
              <strong>During peak season:</strong> Allow 10–12 days after
              approval of the printing matter.
            </li>
            <li>
              <strong>Off-season:</strong> Printing may be completed earlier,
              but we recommend planning your wedding card orders accordingly.
            </li>
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="shipping-days">
          <h2 id="shipping-days">Shipping Days</h2>
          <p>
            We process and dispatch orders from Monday through Saturday,
            excluding public holidays. Orders are sent through trusted delivery
            partners. We aim to ship all items in your order together, but some
            items may be sent separately due to stock availability or
            operational requirements.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="delivery-coverage">
          <h2 id="delivery-coverage">Domestic &amp; International Delivery</h2>
          <p>
            {BRAND} offers delivery within India and internationally. Shipping
            availability, charges and estimated delivery times depend on the
            destination, the products ordered and the delivery service
            available. Shipping charges are confirmed before payment. Please
            provide a complete delivery address, including the country and
            postal code where applicable, and a reachable contact number.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="receiving-your-order"
        >
          <h2 id="receiving-your-order">Receiving Your Order</h2>
          <p>
            If your package appears damaged, opened or tampered with, we
            recommend refusing delivery and contacting our{" "}
            <Link href="/contact">Customer Care team</Link> immediately with
            your order reference number. Following verification, a replacement
            will be arranged as soon as possible, subject to product
            availability. For issues discovered after delivery, contact us
            promptly and refer to our{" "}
            <Link href="/refund-policy">Refund Policy</Link> for reporting
            guidance and resolution details.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="invoice-and-pricing"
        >
          <h2 id="invoice-and-pricing">Invoice &amp; Pricing</h2>
          <p>
            All shipments include an invoice showing the product prices. Please
            provide accurate billing details and let our team know about any
            business or GST invoice requirements before your invoice is
            prepared.
          </p>
        </section>

        <p className={styles.updated}>
          Last updated: <time dateTime="2026-12-03">3 December 2026</time>
        </p>
      </article>
    </div>
  );
}
