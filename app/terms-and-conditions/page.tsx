import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BRAND } from "@/components/siteConfig";
import {
  BUSINESS_ADDRESS_TEXT,
  CONTACT,
  DEFAULT_OG_IMAGE,
  LEGAL_COMPANY_NAME,
  siteUrl,
} from "@/lib/site-config";
import { SHAGUN_ENVELOPES_ENABLED } from "@/lib/storefront-availability";
import styles from "./TermsAndConditions.module.css";

const title = `Terms & Conditions | ${BRAND}`;
const description =
  "Read Beyond Invitation’s terms for website use, wedding invitation orders, pricing, printing approval, INR payments, delivery, cancellations and customer support.";
const images = [siteUrl(DEFAULT_OG_IMAGE)];

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/terms-and-conditions" },
  openGraph: {
    title,
    description,
    url: siteUrl("/terms-and-conditions"),
    siteName: BRAND,
    type: "website",
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

type TermsSection = { id: string; title: string; items: ReactNode[] };

const sections: TermsSection[] = [
  {
    id: "use-of-website",
    title: "Use of Website",
    items: [
      "You may use this website to browse designs, save favourites, submit enquiries and place orders for lawful purposes. Please provide accurate contact, billing and delivery details.",
      "You must not use the website for fraudulent orders, upload harmful files, attempt unauthorised access or interfere with other customers’ use of our services.",
    ],
  },
  {
    id: "product-information",
    title: "Product Information",
    items: [
      `${BRAND} offers wedding invitation cards, wedding boxes, ${SHAGUN_ENVELOPES_ENABLED ? "shagun envelopes, " : ""}potli bags and related stationery and packaging. Please check each product’s description, dimensions, contents and ordering requirements before purchasing.`,
      "We aim to show colours, materials and finishes accurately. Photography, screen settings, paper texture and printing or hand-finishing processes can result in small differences between an image and the finished item.",
      "Minimum order quantities and quantity increments vary by product and are shown in the product’s quantity selector. Contact us before ordering if you need a particular finish, sample or custom specification.",
    ],
  },
  {
    id: "pricing-and-orders",
    title: "Pricing & Orders",
    items: [
      "Displayed product prices include taxes. The product page and cart show the unit price and selected quantity; shipping is calculated separately before payment. Printing and other requested customisation are quoted separately unless expressly included in the product description.",
      "Prices and availability may change before an order is placed. Adding a design to your cart or wishlist does not reserve stock. Products marked ‘Price on request’ require a quotation from our team.",
      "Orders are subject to payment verification, stock availability and confirmation of any custom requirements. If an item is unavailable or a pricing error affects your order, we will contact you before proceeding with any revised price or alternative. Any refund due for an order we cannot fulfil will be handled under our Refund Policy and applicable law.",
    ],
  },
  {
    id: "accuracy-of-information",
    title: "Accuracy of Information",
    items: [
      "We work to keep product descriptions, prices and availability up to date, but occasional errors or omissions may occur. We may correct website information and will contact you if a correction affects an order you have already placed.",
      "Please review your selected design, quantity, contact details and delivery address before payment. Let us know promptly if you notice an error or need to request a change.",
    ],
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    items: [
      "Our brand, website text, photographs, videos, graphics and original designs belong to us or their respective licensors. You may browse and share product links for personal shopping enquiries; reproducing or using these materials commercially requires permission from the rights holder.",
      "You retain your rights in the wording, photographs, logos and artwork you supply. By sending them to us, you confirm that you have permission to use them and allow us to use them as needed to prepare, fulfil and support your order.",
    ],
  },
  {
    id: "printing-and-design-approval",
    title: "Printing & Design Approval",
    items: [
      "Printing services are available on request. You can buy cards without printing, or share printing matter after payment through your order confirmation or eligible order in My Account. Uploading a file is optional and does not constitute final printing approval.",
      "For printing requests, our team will review your files and confirm the printing charges, requirements and final proof with you before production.",
      "Check all names, dates, event details, addresses, spelling, language, layout and artwork carefully before approving a proof. Changes to approved content may involve additional work, charges or time and may not be possible once printing has begun. This does not affect your rights if the finished goods do not match the agreed specification.",
    ],
  },
  {
    id: "currency-and-payments",
    title: "Currency & Payments",
    items: [
      "Our catalogue and order amounts are maintained in Indian rupees (INR). The currency selector displays estimated equivalents using exchange rates. Changing the display currency does not change the currency in which your payment is charged.",
      "Online payments are processed through Razorpay using the payment methods offered at checkout. Payment is charged in INR, and the exact INR amount is shown before payment. Your bank or card provider may apply its own conversion rate or fees.",
      "If your account is debited but payment confirmation is missing, contact us with your order or payment reference so we can check the status. For business billing or GST invoice requirements, contact our team with the correct billing details before the invoice is prepared.",
    ],
  },
  {
    id: "shipping-and-delivery",
    title: "Shipping & Delivery",
    items: [
      "We offer delivery within India and internationally. Shipping availability, charges and estimated delivery times depend on the destination, the products ordered and the delivery service available.",
      <>
        Shipping charges are confirmed before payment. Delivery estimates are
        indicative and apply after dispatch; preparation, printing and approval
        time are additional. Read our{" "}
        <Link href="/shipping-policy">Shipping Policy</Link> for preparation
        timelines, dispatch days and delivery guidance.
      </>,
      "Please provide a complete address and a reachable contact number. If a shipment is delayed, missing, damaged or appears tampered with, contact our team with your order reference so we can investigate with the delivery partner.",
    ],
  },
  {
    id: "cancellations-returns-and-refunds",
    title: "Cancellations, Returns & Refunds",
    items: [
      <>
        Cancellation requests, issue-reporting windows and approved refund
        processing are covered by our{" "}
        <Link href="/refund-policy">Refund Policy</Link>. Contact us as soon as
        possible if you need to cancel; eligibility depends on the policy and
        the stage of processing, printing or dispatch.
      </>,
      "Personalised or specially produced items may have restrictions on change-of-mind cancellations and returns once work has begun. These restrictions do not remove remedies available under applicable law for damaged, defective, incorrect or misdescribed goods.",
      "If there is a problem with your order, send your order reference, a description of the issue and clear photographs where relevant. Our team will review the issue and confirm the appropriate next steps. Please contact us before sending products back.",
    ],
  },
  {
    id: "accounts-and-privacy",
    title: "Accounts & Privacy",
    items: [
      "You can shop as a guest or create an account. Keep your account credentials and private order-access links secure, and contact us if you suspect unauthorised access. Your cart and guest wishlist are saved on your device; signed-in wishlists are associated with your account.",
      <>
        Our <Link href="/privacy-policy">Privacy Policy</Link> explains how we
        use contact details, order information, uploaded printing matter and
        cookies. Please read it when using our website or sharing information
        with us.
      </>,
    ],
  },
  {
    id: "third-party-services",
    title: "Third-Party Services",
    items: [
      "Payments, delivery, maps and other website features may involve third-party providers with their own terms and privacy policies. We remain your point of contact for questions about your order.",
    ],
  },
  {
    id: "responsibility-and-consumer-rights",
    title: "Responsibility & Consumer Rights",
    items: [
      "We take reasonable care in operating the website and fulfilling orders. Technical interruptions, production issues or transport disruption can affect service; please contact us if these affect your purchase so we can discuss the next steps.",
      "Nothing in these Terms or our related policies limits rights or remedies available to you under applicable consumer protection law. Descriptions of production variation or third-party services do not exclude responsibility where the law requires it.",
    ],
  },
  {
    id: "governing-law",
    title: "Governing Law",
    items: [
      "These Terms are governed by the laws of India. Please contact us first if you have a concern so we can try to resolve it. This does not restrict your right to approach a competent court, consumer commission or other authority available under applicable law.",
    ],
  },
  {
    id: "changes-to-these-terms",
    title: "Changes to These Terms",
    items: [
      "We may update these Terms as our products, services or legal requirements change. The updated version and revision date will appear on this page. Changes apply to future use and orders and do not remove rights relating to an existing purchase.",
    ],
  },
];

export default function TermsAndConditionsPage() {
  return (
    <div className={styles.page}>
      <article className={styles.article} aria-labelledby="terms-title">
        <header>
          <h1 id="terms-title">Terms &amp; Conditions</h1>
          <p className={styles.introduction}>
            Welcome to {BRAND}, operated by {LEGAL_COMPANY_NAME}. These terms
            and conditions (“Terms”) apply to your use of our website and to
            purchases of our products and services. By using the website or
            placing an order, you agree to these Terms. Please read them
            together with our shipping, refund and privacy policies before
            purchasing.
          </p>
        </header>

        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className={styles.section}
            aria-labelledby={`${section.id}-title`}
          >
            <h2 id={`${section.id}-title`}>{section.title}</h2>
            <ul>
              {section.items.map((item, index) => (
                <li key={`${section.id}-${index}`}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <section
          id="contact-us"
          className={styles.section}
          aria-labelledby="terms-contact-title"
        >
          <h2 id="terms-contact-title">Contact Us</h2>
          <p>
            For questions about these Terms, an order or printing requirements,
            please contact our team with your order reference where available.
          </p>
          <address className={styles.contact}>
            <p>
              {BRAND} · {LEGAL_COMPANY_NAME}
            </p>
            <p>{BUSINESS_ADDRESS_TEXT}, West Bengal, India</p>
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
          </address>
        </section>

        <p className={styles.updated}>
          Last updated: <time dateTime="2026-12-03">3 December 2026</time>
        </p>
      </article>
    </div>
  );
}
