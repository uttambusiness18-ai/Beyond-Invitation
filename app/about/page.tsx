// app/about/page.tsx

import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { BRAND, TAGLINE } from "@/components/siteConfig";
import { getBrandIdentity, getOrganizationIdentity } from "@/lib/business-schema";
import { BUSINESS_ADDRESS_TEXT, BUSINESS_DESCRIPTION, siteUrl } from "@/lib/site-config";
import { SHAGUN_ENVELOPES_ENABLED } from "@/lib/storefront-availability";

export const metadata: Metadata = {
  title: "About Our Wedding Card Manufacturing",
  description: BUSINESS_DESCRIPTION,
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: `About Our Wedding Card Manufacturing | ${BRAND}`,
    description: BUSINESS_DESCRIPTION,
    url: siteUrl("/about"),
  },
};

const highlights = [
  { value: "65+", label: "Years of Legacy" },
  { value: SHAGUN_ENVELOPES_ENABLED ? "3" : "2", label: "Celebrations Categories" },
  { value: "Premium", label: SHAGUN_ENVELOPES_ENABLED ? "Cards, Envelopes & Packaging" : "Cards & Packaging" },
  { value: "Kolkata", label: "Wedding Card Manufacturer" },
];

const values = [
  {
    no: "01",
    title: "A legacy built on trust",
    text: "Beyond Invitation is the brand of Bharat Agency Wedding Cards Pvt. Ltd., a company that has been around for more than 65 years and has served families through generations of celebrations.",
  },
  {
    no: "02",
    title: "From greetings to weddings",
    text: "The journey started with greeting cards and gradually expanded into wedding cards, carrying forward the same warmth, care and personal touch that made every message feel special.",
  },
  {
    no: "03",
    title: "Tradition with new ideas",
    text: SHAGUN_ENVELOPES_ENABLED
      ? "Today, the company offers wedding cards, shagun envelopes and boxes, blending decades of experience with designs made for modern Indian celebrations."
      : "Today, the company offers wedding cards and boxes, blending decades of experience with designs made for modern Indian celebrations.",
  },
];

const services = [
  "Wedding Cards",
  "Designer Wedding Cards",
  ...(SHAGUN_ENVELOPES_ENABLED ? ["Shagun / Money Envelopes"] : []),
  "Special Occasion Cards",
];

const process = [
  {
    title: "Discover",
    text: "Explore collections by style, religion, theme, finish and budget.",
  },
  {
    title: "Select",
    text: "Shortlist designs, quantities and matching stationery for your event.",
  },
  {
    title: "Order",
    text: "Confirm your order details and complete secure online payment.",
  },
  {
    title: "Celebrate",
    text: "Receive invitations that set the perfect tone for your occasion.",
  },
];

export default function AboutPage() {
  return (
    <main className="overflow-x-clip bg-white text-ink">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          "@id": `${siteUrl("/about")}#webpage`,
          url: siteUrl("/about"),
          name: `About Our Wedding Card Manufacturing | ${BRAND}`,
          description: BUSINESS_DESCRIPTION,
          mainEntity: getBrandIdentity(),
          about: getOrganizationIdentity(),
        }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-paper">
        <div className="absolute inset-0 pointer-events-none opacity-[0.05]">
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-carbon" />
          <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-gold" />
        </div>

        <div className="relative mx-auto grid min-w-0 max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 md:px-8 lg:grid-cols-2 lg:gap-12 lg:px-10 lg:py-24">
          <div className="min-w-0 max-w-2xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.1em] text-carbon">
              About Beyond Invitation
            </p>

            <h1 className="break-words font-display text-4xl leading-[1.08] text-carbon sm:text-5xl lg:text-[3.25rem] xl:text-6xl">
              Wedding card manufacturer in Kolkata.
            </h1>

            <p className="mt-6 text-base leading-8 text-ink-mid sm:text-lg">
              {BUSINESS_DESCRIPTION}
            </p>

            <p className="mt-4 text-base leading-8 text-ink-mid sm:text-lg">
              We manufacture wedding invitation cards and sell them under the
              {" "}{BRAND} brand. Our business carries a legacy of over 65 years,
              beginning with greeting cards and growing into wedding invitations.
              Today, our collections include {SHAGUN_ENVELOPES_ENABLED ? "wedding cards, shagun envelopes and boxes" : "wedding cards and boxes"} for celebrations that deserve a beautiful beginning.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/collections/wedding"
                className="inline-flex items-center justify-center rounded-full bg-carbon px-7 py-3 text-center text-base font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-carbon-dark"
              >
                Explore Cards
              </Link>

              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-full border border-carbon/25 bg-white/50 px-7 py-3 text-center text-base font-semibold uppercase tracking-[0.1em] text-carbon transition hover:border-carbon hover:bg-white"
              >
                Contact Us
              </Link>
            </div>
          </div>

          <div className="w-full">
            <div className="mx-auto max-w-xl rounded-[2rem] border border-carbon/10 bg-white p-4 shadow-[0_24px_80px_rgba(62,12,23,0.12)] lg:ml-auto">
              <div className="rounded-[1.5rem] bg-gradient-to-br from-carbon via-maroon to-carbon-dark p-6 text-white sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-light">
                  {TAGLINE}
                </p>

                <div className="my-8 border-y border-white/15 py-8 sm:my-10 sm:py-10">
                  <p className="font-serif text-3xl leading-snug sm:text-4xl">
                    “A legacy that began with greetings now helps families
                    celebrate weddings, festivals and special moments
                    beautifully.”
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {highlights.map((item) => (
                    <div
                      key={item.label}
                      className="min-h-[118px] rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"
                    >
                      <p className="font-display text-2xl leading-none text-gold-light sm:text-3xl">
                        {item.value}
                      </p>
                      <p className="mt-3 text-sm uppercase leading-5 tracking-[0.1em] text-white/85">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Brand statement */}
      <section className="px-4 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
            A legacy beyond ordinary invitations
          </p>

          <h2 className="mx-auto mt-4 max-w-4xl font-display text-3xl leading-tight text-carbon sm:text-4xl lg:text-5xl">
            From greeting cards to wedding cards, our story has always been
            about celebrations.
          </h2>

          <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-ink-mid sm:text-lg">
            Beyond Invitation carries forward the heritage of Bharat Agency
            Wedding Cards Pvt. Ltd., a name that has been around for more than
            six decades. Over the years, the company expanded from greeting
            cards into wedding cards, and then into celebration essentials like
            {SHAGUN_ENVELOPES_ENABLED ? "shagun envelopes and boxes" : "boxes"}. Every product we make
            is rooted in experience, trust and the joy of helping families mark
            important moments.
          </p>
        </div>
      </section>

      {/* Values */}
      <section className="bg-paper px-4 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.1em] text-carbon">
              Why choose us
            </p>

            <h2 className="mt-4 font-display text-3xl leading-tight text-carbon sm:text-4xl lg:text-5xl">
              Built on heritage, crafted for today.
            </h2>
          </div>

          <div className="grid items-stretch gap-6 md:grid-cols-3">
            {values.map((item) => (
              <article
                key={item.no}
                className="flex h-full flex-col rounded-[1.75rem] border border-carbon/10 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl sm:p-8"
              >
                <p className="font-display text-4xl leading-none text-gold-ink">
                  {item.no}
                </p>

                <h3 className="mt-6 font-display text-2xl leading-tight text-carbon">
                  {item.title}
                </h3>

                <p className="mt-4 flex-1 leading-7 text-ink-mid">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="px-4 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto grid min-w-0 max-w-7xl items-start gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="min-w-0 max-w-xl">
            <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
              What we make
            </p>

            <h2 className="mt-4 font-display text-3xl leading-tight text-carbon sm:text-4xl lg:text-5xl">
              Stationery for weddings, festivals and special occasions.
            </h2>

            <p className="mt-5 leading-8 text-ink-mid">
              {SHAGUN_ENVELOPES_ENABLED
                ? "From wedding cards that announce a new beginning to shagun envelopes that complete festive gifting, our"
                : "From wedding cards that announce a new beginning to boxes that complete festive gifting, our"}{" "}
              collections are designed to bring elegance, tradition and
              presentation together.
            </p>

            <p className="mt-4 leading-8 text-ink-mid">
              Dealers, retailers and resellers can visit our{" "}
              <Link href="/wholesale" className="text-carbon underline underline-offset-4 hover:text-carbon-dark">
                Wholesale &amp; Trade page
              </Link>{" "}
              to discuss wedding card sourcing and request sample kits.
            </p>

            <Link
              href="/collections/wedding"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-carbon px-7 py-3 text-base font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-carbon-dark"
            >
              View Collection
            </Link>
          </div>

          <div className="grid items-stretch gap-4 sm:grid-cols-2">
            {services.map((service) => (
              <div
                key={service}
                className="flex h-full flex-col rounded-3xl border border-carbon/10 bg-paper p-6"
              >
                <div className="mb-5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-carbon text-gold-light">
                  ✦
                </div>

                <h3 className="font-display text-2xl leading-tight text-carbon">
                  {service}
                </h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="bg-carbon px-4 py-14 text-white sm:px-6 sm:py-16 md:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-4xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-light">
              Simple process
            </p>

            <h2 className="mt-4 font-display text-3xl leading-tight sm:text-4xl lg:text-5xl">
              From idea to invitation, beautifully managed.
            </h2>
          </div>

          <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {process.map((step, index) => (
              <article
                key={step.title}
                className="flex h-full flex-col rounded-[1.75rem] border border-white/15 bg-white/10 p-6"
              >
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-light">
                  Step {index + 1}
                </p>

                <h3 className="mt-5 font-display text-3xl leading-tight">
                  {step.title}
                </h3>

                <p className="mt-4 flex-1 leading-7 text-white/85">
                  {step.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-carbon/10 bg-paper">
          <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
            <div className="min-w-0 p-5 sm:p-8 lg:p-10 xl:p-12">
              <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
                Visit Beyond Invitation
              </p>

              <h2 className="mt-4 max-w-3xl font-display text-3xl leading-tight text-carbon sm:text-4xl lg:text-5xl">
                Let us help you choose the card that feels right.
              </h2>

              <p className="mt-5 max-w-2xl leading-8 text-ink-mid">
                Share your theme, function details, quantity and budget. Our
                team will help you shortlist suitable designs and guide you
                through selection, ordering and delivery.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-white p-5">
                  <p className="text-sm font-semibold uppercase tracking-[0.1em] text-carbon">
                    Location
                  </p>
                  <p className="mt-3 break-words leading-7 text-ink-mid [overflow-wrap:anywhere]">
                    {BUSINESS_ADDRESS_TEXT}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-5">
                  <p className="text-sm font-semibold uppercase tracking-[0.1em] text-carbon">
                    Contact
                  </p>

                  <p className="mt-3 break-words leading-7 text-ink-mid [overflow-wrap:anywhere]">
                    WhatsApp: +91 7044815488
                    <br />
                    Email: contact@khushionline.net
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center rounded-full bg-carbon px-7 py-3 text-center text-base font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-carbon-dark"
                >
                  Enquire Now
                </Link>

                <Link
                  href="/faq"
                  className="inline-flex items-center justify-center rounded-full border border-carbon/25 bg-white/50 px-7 py-3 text-center text-base font-semibold uppercase tracking-[0.1em] text-carbon transition hover:border-carbon hover:bg-white"
                >
                  Read FAQs
                </Link>
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-center bg-gradient-to-br from-gold-pale via-white to-paper p-5 sm:p-8 lg:p-10 xl:p-12">
              <div className="flex min-h-[320px] min-w-0 w-full max-w-md flex-col justify-between rounded-[1.75rem] border border-carbon/10 bg-white p-6 shadow-sm sm:min-h-[360px] sm:p-8">
                <div>
                  <p className="font-display text-5xl leading-none text-carbon">
                    BI
                  </p>

                  <p className="mt-4 text-sm font-semibold uppercase tracking-[0.1em] text-gold-ink">
                    Leave an impression
                  </p>
                </div>

                <div className="mt-16">
                  <p className="font-serif text-3xl leading-tight text-carbon sm:text-4xl">
                    {SHAGUN_ENVELOPES_ENABLED ? "Wedding cards and shagun envelopes" : "Wedding cards and boxes"} backed
                    by a 65+ year legacy.
                  </p>

                  <div className="mt-8 h-px bg-carbon/10" />

                  <p className="mt-6 text-base leading-7 text-ink-mid">
                    Traditional. Modern. Elegant. Made for your
                    celebration.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
