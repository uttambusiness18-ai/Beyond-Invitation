import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/components/siteConfig";
import {
  BUSINESS_ADDRESS_TEXT,
  CONTACT,
  DEFAULT_OG_IMAGE,
  LEGAL_COMPANY_NAME,
  siteUrl,
} from "@/lib/site-config";
import styles from "@/components/policies/PolicyPage.module.css";

const title = `Privacy Policy | ${BRAND}`;
const description =
  "Learn how Beyond Invitation handles account details, orders, printing files, payments, currency preferences and cookies for customers in India and internationally.";
const images = [siteUrl(DEFAULT_OG_IMAGE)];

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/privacy-policy" },
  openGraph: {
    title,
    description,
    url: siteUrl("/privacy-policy"),
    siteName: BRAND,
    type: "website",
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.page}>
      <article
        className={styles.article}
        aria-labelledby="privacy-policy-title"
      >
        <h1 id="privacy-policy-title">Privacy Policy</h1>

        <section className={styles.section} aria-labelledby="about-this-policy">
          <h2 id="about-this-policy">About This Policy</h2>
          <p>
            {BRAND} is operated by {LEGAL_COMPANY_NAME}. This policy explains
            how we handle information when you browse our wedding invitations,
            make an enquiry, create an account, place an order or share printing
            matter with us. It applies to customers in India and
            internationally, including those who contact us by phone, email or
            WhatsApp.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="information-we-collect"
        >
          <h2 id="information-we-collect">Information We Collect</h2>
          <ul>
            <li>
              <strong>Contact and enquiry details:</strong> Your name, phone
              number, email address and any card preferences, quantity, event
              date, budget, design requirements or messages you provide.
            </li>
            <li>
              <strong>Order and delivery details:</strong> Products, quantities,
              prices, recipient details, billing and delivery addresses,
              country, postal code, instructions and payment, shipping and
              refund references. Pending order details may be saved before
              payment is completed.
            </li>
            <li>
              <strong>Account details:</strong> Sign-in information, an optional
              profile name, saved products and orders associated with your
              account.
            </li>
            <li>
              <strong>Printing and support content:</strong> Invitation wording,
              names, event details, artwork, files, notes, design instructions
              and messages you share for an enquiry, order or support request.
            </li>
            <li>
              <strong>Technical information:</strong> IP address, browser and
              device information, approximate country, page requests and
              information from cookies and browser storage, as explained below.
            </li>
          </ul>
        </section>

        <section
          className={styles.section}
          aria-labelledby="how-we-use-information"
        >
          <h2 id="how-we-use-information">How We Use Your Information</h2>
          <p>
            We use these details to answer enquiries, recommend cards, prepare
            quotations, process payments and orders, coordinate printing and
            proof approval, issue invoices, arrange delivery and handle support,
            cancellations or refunds. We also use information to maintain
            accounts, prevent misuse, investigate technical issues, measure
            website performance and keep necessary business records.
          </p>
          <p>
            We may contact you about your enquiry or order by phone, email or
            WhatsApp. If you receive promotional messages, you can ask us to
            stop them using the contact details below. Order updates, proof
            approvals and support responses may still be needed to complete your
            request.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="accounts-and-browser-storage"
        >
          <h2 id="accounts-and-browser-storage">
            Accounts &amp; Browser Storage
          </h2>
          <p>
            You can shop as a guest or create an account using email and
            password or Google sign-in. Supabase Auth manages sign-in,
            confirmation emails, password recovery and sessions. Google sign-in
            shares account details such as your name and email address.
          </p>
          <p>
            Your cart, guest wishlist, delivery postal code and chosen currency
            are saved in this browser on this device. Checkout drafts and order
            notes use session storage to help you resume checkout. These drafts
            can include contact and delivery details; clearing browser storage
            does not delete orders already saved with us.
          </p>
          <p>
            When you sign in, available guest wishlist items are added to your
            account wishlist in Supabase so you can access them across devices.
            These records contain your account ID, saved product identifiers and
            the time they were added. You can remove saved items while signed
            in; clearing browser storage alone does not remove your account
            wishlist.
          </p>
          <p>
            If you accept optional cookies, we also record the products and
            quantities in your cart and wishlist, changes to those selections,
            and the time of each update in Supabase. A random browser identifier
            groups this activity. Signed-in activity is linked to your account.
            If you submit an enquiry in the same browser, we can link its name,
            email and mobile number to your selections to follow up about them,
            including when you shop as a guest. The report can also show an
            available account phone number or a phone number from a recent
            checkout associated with that account. Checkout addresses, order
            notes and enquiry messages are not included.
          </p>
          <p>
            After a successful enquiry, a signed receipt cookie can remain in
            your browser for up to 24 hours. It contains an enquiry reference,
            not your phone number, and links to shopping activity only after you
            accept optional cookies. Choosing Essential only clears this
            receipt. Guests who have not supplied contact details remain
            unidentified in the activity report.
          </p>
          <p>
            Shopping activity reports cover the last 90 days; older records are
            removed during routine cleanup. Choosing Essential only stops new
            shopping activity reports and removes the reporting cookie. Your
            cart and wishlist continue to work.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="location-and-currency"
        >
          <h2 id="location-and-currency">
            Location &amp; Currency Preferences
          </h2>
          <p>
            To suggest a display currency, we use an approximate country code
            provided by our hosting service, with your browser language or time
            zone as a fallback. The currency selector does not request GPS or
            precise device location. You can change the currency yourself or
            return to automatic selection.
          </p>
          <p>
            A currency you select is remembered in your browser. Our server
            obtains exchange rates from ExchangeRate-API without forwarding your
            IP address, cookies or contact details to that service. Converted
            prices are display estimates; online payments are processed in
            Indian Rupees (INR).
          </p>
        </section>

        <section className={styles.section} aria-labelledby="payments">
          <h2 id="payments">Payments</h2>
          <p>
            Online payments are processed through Razorpay. We share the order
            amount and necessary customer and order details with Razorpay to
            open and process checkout. We store payment references and status to
            verify payments, fulfil orders and manage refunds.
          </p>
          <p>
            Our website does not collect or store your full card number, CVV,
            UPI PIN or banking password. Payment credentials you enter in the
            payment gateway are handled by the payment provider under its own
            privacy and security policies.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="printing-files-and-personal-details"
        >
          <h2 id="printing-files-and-personal-details">
            Printing Files &amp; Personal Details
          </h2>
          <p>
            Printing matter uploaded for an order, including the file name, file
            type, notes and order association, is stored using Supabase.
            Printing files use private storage and temporary download links. We
            use the content for order-related design, proofing, printing,
            corrections and support, and may share the necessary material with
            the people carrying out that work.
          </p>
          <p>
            Please share only the details needed for your invitation and ensure
            you have permission to provide other people&apos;s information or
            artwork. Uploading a file is separate from approving the final
            printing proof. Files and approvals may be retained with the order
            for corrections, reprints and support; contact us about removal.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="cookies-and-measurement"
        >
          <h2 id="cookies-and-measurement">
            Cookies &amp; Website Measurement
          </h2>
          <p>
            Cookies and browser storage support sign-in, shopping selections,
            checkout and your preferences. Your cookie choice is saved for up to
            one year, unless you change it or clear the stored preference.
          </p>
          <ul>
            <li>
              <strong>Before a choice or with Essential only:</strong> Our
              Google tag keeps optional advertising and analytics storage
              denied. Limited Google Ads conversion and consent signals still
              reach Google without optional Google cookies. Google can receive
              ordinary request information such as your IP address, browser,
              request time and page information. Cookieless measurement does not
              mean that no information is sent.
            </li>
            <li>
              <strong>When you accept optional cookies:</strong> Google can use
              advertising and analytics cookies, and we send Google Analytics
              page views with page titles and page and referring URLs. Private
              query fields and fragments are removed from those URLs.
              Advertising user data and ad personalization remain disabled; this
              integration does not enable enhanced conversions or remarketing.
            </li>
            <li>
              <strong>Conversion events:</strong> A confirmed purchase sends a
              unique order reference, value and currency. A successful enquiry
              sends a fixed measurement value of INR 1. These events do not
              include submitted names, email addresses, telephone numbers,
              addresses, enquiry messages or order notes. Private order access
              tokens are excluded from tracking URLs.
            </li>
          </ul>
          <p>
            Use <strong>Cookie preferences</strong> in the footer to change your
            choice. Essential only declines optional Google cookies and Google
            Analytics page views, and stops our cart and wishlist activity
            reports; limited cookieless Google Ads signals continue. Changing
            this choice does not itself erase cookies previously saved by
            Google. You can remove cookies and other site data through your
            browser settings, though doing so may sign you out or clear shopping
            preferences.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="google-customer-reviews"
        >
          <h2 id="google-customer-reviews">Google Customer Reviews</h2>
          <p>
            On eligible confirmed orders, Google Customer Reviews displays a
            survey invitation. Your order reference, email address, delivery
            country and estimated delivery date are shared with Google when that
            invitation is displayed, before you choose whether to participate.
            Google sends the survey email only if you choose Yes. This survey
            choice is separate from your cookie preference.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="chat-assistant">
          <h2 id="chat-assistant">Chat Assistant</h2>
          <p>
            When our chat assistant is available and you use it, the
            conversation is saved in your browser&apos;s session storage. Recent
            messages and relevant public page or product context are sent
            through our server to Google Gemini to generate a response. Please
            do not enter payment credentials, passwords or unnecessary personal
            details in chat. You can also contact our team directly for help.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="sharing-and-international-orders"
        >
          <h2 id="sharing-and-international-orders">
            Sharing Information &amp; International Orders
          </h2>
          <p>
            We do not sell your personal information. We share relevant
            information with providers that help us host the website, manage
            accounts and records, process payments, store files, communicate
            with you, prepare printed products and deliver orders. These include
            Supabase, Razorpay, Google services and delivery partners such as
            Shiprocket. Enquiries may also be forwarded to our business
            management system when that integration is enabled.
          </p>
          <p>
            Delivery partners receive the recipient, contact, address and
            shipment details needed to arrange delivery. For international
            orders, necessary information may also be used for cross-border
            shipment documentation. Our service providers may process
            information outside your country of residence. We may also disclose
            information when required by law or to address fraud, disputes or
            security incidents.
          </p>
          <p>
            External services, including payment pages, WhatsApp, courier
            tracking and showroom maps or directions, have their own privacy
            practices. Google services are described in the{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noreferrer"
            >
              Google Privacy Policy
            </a>
            .
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="retention-and-security"
        >
          <h2 id="retention-and-security">Data Retention &amp; Security</h2>
          <p>
            We retain account information, enquiries, order and payment
            references, printing files and support records as needed for the
            purposes described here. The period depends on the type of record,
            outstanding orders, support needs, accounting obligations and
            dispute or legal requirements. Clearing browser data does not erase
            these business records.
          </p>
          <p>
            Account authentication, order access checks and private printing
            file storage help protect information. Keep your account credentials
            and private order or receipt links confidential. No internet
            transmission or storage system can be guaranteed completely secure;
            contact us if you suspect misuse of your account or order details.
          </p>
        </section>

        <section
          className={styles.section}
          aria-labelledby="your-choices-and-requests"
        >
          <h2 id="your-choices-and-requests">
            Your Choices &amp; Privacy Requests
          </h2>
          <p>
            Contact us to request access to, correction or deletion of personal
            information, to raise a privacy concern or to withdraw consent where
            processing relies on it. We may need to verify your identity before
            acting. Requests are handled subject to applicable law; information
            needed for an existing order, required records or a dispute may need
            to be retained. We will explain any relevant limits when responding.
          </p>
          <p>
            Cookie choices, saved wishlist items and currency preferences can be
            managed using the website controls described above. A privacy
            request or marketing opt-out does not automatically cancel an order;
            see our <Link href="/refund-policy">Refund Policy</Link> for
            cancellation requests.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="childrens-privacy">
          <h2 id="childrens-privacy">Children&apos;s Privacy</h2>
          <p>
            Our shopping and account services are intended for adults. If you
            believe a child has submitted personal information without
            appropriate permission, contact us so we can review the matter and
            address it. Please take care when sharing children&apos;s names or
            photographs as part of invitation content.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="policy-updates">
          <h2 id="policy-updates">Changes to This Policy</h2>
          <p>
            We may update this page as our website, services or privacy
            practices change. The date below shows when it was last revised. Any
            choices or permissions required for a new use of information will be
            handled separately from this policy notice.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="privacy-contact">
          <h2 id="privacy-contact">Contact Us</h2>
          <p>
            For privacy questions, information requests or concerns, contact our
            team through the <Link href="/contact">Contact Us page</Link> or the
            details below.
          </p>
          <address className={styles.contact}>
            {BRAND} &mdash; {LEGAL_COMPANY_NAME}
            <br />
            {BUSINESS_ADDRESS_TEXT}, West Bengal, India
            <br />
            Email: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            <br />
            Phone:{" "}
            <a href={`tel:+${CONTACT.whatsappNumber}`}>
              {CONTACT.displayPhone}
            </a>
            <br />
            WhatsApp:{" "}
            <a
              href={`https://wa.me/${CONTACT.whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
            >
              {CONTACT.displayPhone}
            </a>
          </address>
        </section>

        <p className={styles.updated}>
          Last updated: <time dateTime="2026-12-03">3 December 2026</time>
        </p>
      </article>
    </div>
  );
}
