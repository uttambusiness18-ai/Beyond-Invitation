import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/components/siteConfig";
import {
  BUSINESS_ADDRESS_TEXT,
  CONTACT,
  DEFAULT_OG_IMAGE,
  siteUrl,
} from "@/lib/site-config";
import styles from "@/components/policies/PolicyPage.module.css";

const title = `Refund Policy | ${BRAND}`;
const description =
  "Read Beyond Invitation’s policy for cancellations, printed and custom orders, damaged or incorrect products, approved refunds and customer support for domestic and international orders.";
const images = [siteUrl(DEFAULT_OG_IMAGE)];

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/refund-policy" },
  openGraph: {
    title,
    description,
    url: siteUrl("/refund-policy"),
    siteName: BRAND,
    type: "website",
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function RefundPolicyPage() {
  return (
    <div className={styles.page}>
      <article className={styles.article} aria-labelledby="refund-policy-title">
        <h1 id="refund-policy-title">Refund Policy</h1>

        <section
          className={styles.section}
          aria-labelledby="returns-and-exchanges"
        >
          <h2 id="returns-and-exchanges">Returns &amp; Exchanges</h2>
          <p>
            This policy applies to {BRAND} orders delivered within India and
            internationally. We do not offer routine returns or exchanges for a
            change of mind. Please check your design, quantity and
            specifications before ordering. Damaged, defective, incorrect or
            misdescribed items are handled separately under the issue-resolution
            process below.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="order-cancellations"
        >
          <h2 id="order-cancellations">Order Cancellations</h2>
          <p>
            Cancellation requests are reviewed individually and are not
            automatically approved.
          </p>
          <ul>
            <li>
              <strong>Request window:</strong> Contact our team within 12 hours
              of placing the order, with your order reference and reason for
              cancellation.
            </li>
            <li>
              <strong>Duplicate orders:</strong> If the same product and
              quantity were ordered more than once within a 24-hour period, the
              duplicate order may be eligible for review. The 12-hour
              cancellation request window still applies.
            </li>
            <li>
              <strong>Orders in progress:</strong> Requests received after the
              request window or after processing or dispatch may not be
              accepted. Once an order has been processed or shipped, routine
              cancellation is unavailable.
            </li>
          </ul>
          <p>
            A cancellation restriction does not prevent you from reporting a
            damaged, defective or incorrect product.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="printed-and-custom-orders"
        >
          <h2 id="printed-and-custom-orders">
            Printed &amp; Custom-Made Orders
          </h2>
          <p>
            Printed and specially manufactured orders are not eligible for
            routine cancellation, return, refund or exchange because you change
            your mind or your event details change. Review names, dates,
            wording, layout and other specifications carefully before approving
            your printing proof.
          </p>
          <p>
            If you need a change, contact us immediately so we can check the
            stage of production and confirm what is possible. Uploading printing
            matter is not final proof approval. If the delivered products are
            defective or do not match the agreed specification, report the issue
            as described below.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="damaged-or-incorrect-products"
        >
          <h2 id="damaged-or-incorrect-products">
            Damaged, Defective or Incorrect Products
          </h2>
          <p>
            We review manufacturing defects, shipping damage and fulfilment
            errors to determine the appropriate resolution.
          </p>
          <ul>
            <li>
              Notify our customer support team within 48 hours of delivery with
              your order reference, a description of the issue and clear
              photographs where relevant.
            </li>
            <li>
              Following review, an approved replacement may be arranged at no
              additional charge, subject to availability.
            </li>
            <li>
              An exchange may be considered for an incorrect item, or for a
              damaged item when an identical replacement is unavailable. If a
              replacement is not feasible, a refund may be considered following
              review.
            </li>
          </ul>
          <p>
            Please contact us before returning any products so we can confirm
            the next steps. If the package appears damaged, opened or tampered
            with at delivery, follow the guidance in our{" "}
            <Link href="/shipping-policy">Shipping &amp; Delivery Policy</Link>.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="refund-processing">
          <h2 id="refund-processing">Refund Processing</h2>
          <p>
            Refund requests require review and confirmation. Refunds for
            approved cancelled orders are processed within 21 working days from
            the date of refund confirmation, rather than the date of the order
            or request. For another approved resolution, our team will confirm
            the applicable refund details with you.
          </p>
          <p>
            If your account was debited but you have not received payment
            confirmation, contact us with the order or Razorpay payment
            reference so we can check the transaction status. A missing
            confirmation alone does not mean the order has been cancelled or
            refunded.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="your-consumer-rights"
        >
          <h2 id="your-consumer-rights">Your Consumer Rights</h2>
          <p>
            The request windows and routine-return restrictions above do not
            limit rights or remedies available under applicable consumer
            protection law. This includes rights relating to defective,
            incorrect or misdescribed goods and any delivery-related remedies
            required by law.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="refund-customer-support"
        >
          <h2 id="refund-customer-support">Customer Support</h2>
          <p>
            For a cancellation request, order issue or refund update, contact
            our team with your order reference. Please include both order
            references when reporting a duplicate purchase.
          </p>
          <address className={styles.contact}>
            <p>
              Email: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </p>
            <p>
              Phone:{" "}
              <a href={`tel:+${CONTACT.whatsappNumber}`}>
                {CONTACT.displayPhone}
              </a>
            </p>
            <p>
              <a
                href={`https://wa.me/${CONTACT.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp
              </a>
              <span aria-hidden="true"> · </span>
              <Link href="/contact">Contact form</Link>
            </p>
            <p>
              {BRAND}, {BUSINESS_ADDRESS_TEXT}, West Bengal, India
            </p>
          </address>
        </section>

        <p className={styles.updated}>
          Last updated: <time dateTime="2026-12-03">3 December 2026</time>
        </p>
      </article>
    </div>
  );
}
