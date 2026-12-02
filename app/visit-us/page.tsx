// app/visit-us/page.tsx
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BUSINESS_ADDRESS_TEXT,
  BUSINESS_IMAGE,
  BUSINESS_NAME,
  CONTACT,
  SITE_NAME,
  siteUrl,
} from "@/lib/site-config";
import { getBusinessIdentity } from "@/lib/business-schema";
import JsonLd from "@/components/seo/JsonLd";
import { SHAGUN_ENVELOPES_ENABLED } from "@/lib/storefront-availability";

const title = `Visit ${BUSINESS_NAME}`;
const description = `Visit the showroom of ${BUSINESS_NAME}, a wedding invitation card manufacturer, at ${BUSINESS_ADDRESS_TEXT}.`;
const images = [
  { url: siteUrl(BUSINESS_IMAGE), alt: `${BUSINESS_NAME} showroom in Kolkata` },
];

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: {
    canonical: "/visit-us",
  },
  openGraph: {
    title,
    description,
    siteName: SITE_NAME,
    type: "website",
    url: siteUrl("/visit-us"),
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function VisitUsPage() {
  const business = getBusinessIdentity();
  return (
    <main className="min-h-screen bg-[#fffaf5]">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            business,
            {
              "@type": "WebPage",
              "@id": `${siteUrl("/visit-us")}#webpage`,
              url: siteUrl("/visit-us"),
              name: title,
              description,
              mainEntity: { "@id": business["@id"] },
              primaryImageOfPage: {
                "@type": "ImageObject",
                url: siteUrl(BUSINESS_IMAGE),
              },
            },
          ],
        }}
      />
      <section className="border-b border-amber-100 bg-gradient-to-br from-[#fff7ed] via-white to-[#fef3c7]">
        <div className="mx-auto grid min-w-0 max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:px-8 lg:py-20 xl:grid-cols-[minmax(0,1fr)_430px]">
          {/* Text */}
          <div className="min-w-0">
            <p className="mb-3 text-base font-semibold uppercase tracking-[0.1em] text-amber-700">
              Visit Us
            </p>

            <h1 className="max-w-3xl break-words font-serif text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
              Experience our wedding card collection in person.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-neutral-700 sm:text-lg">
              Meet {BUSINESS_NAME}, a wedding invitation card manufacturer, at
              our Kolkata showroom. Explore{" "}
              {SHAGUN_ENVELOPES_ENABLED
                ? "wedding cards, boxes and fancy money envelopes"
                : "wedding cards and boxes"}
              . Our team will help you choose designs, understand finishes and
              plan the right invitation for your celebration.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
                <p className="text-base font-semibold uppercase tracking-[0.1em] text-amber-700">
                  Showroom Address
                </p>
                <p className="mt-3 break-words text-base leading-7 text-neutral-800 [overflow-wrap:anywhere]">
                  {BUSINESS_ADDRESS_TEXT}
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
                <p className="text-base font-semibold uppercase tracking-[0.1em] text-amber-700">
                  Contact
                </p>
                <p className="mt-3 break-words text-base leading-7 text-neutral-800 [overflow-wrap:anywhere]">
                  WhatsApp: +91 7044815488
                  <br />
                  Phone: 033-22428918
                  <br />
                  contact@khushionline.net
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="https://wa.me/917044815488"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-neutral-950 px-6 py-3 text-base font-semibold text-white transition hover:bg-amber-800"
              >
                Chat on WhatsApp
              </Link>

              <Link
                href={CONTACT.googleMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-amber-300 bg-white px-6 py-3 text-base font-semibold text-neutral-900 transition hover:bg-amber-100"
              >
                Open in Google Maps
              </Link>
            </div>
          </div>

          {/* Storefront Image */}
          <div className="relative min-w-0">
            <div className="absolute -inset-4 rounded-[2rem] bg-amber-200/30 blur-2xl" />

            <div className="relative overflow-hidden rounded-[2rem] border border-amber-100 bg-white p-3 shadow-xl">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[1.5rem]">
                <Image
                  src="/visit-us/bharat-agency-storefront.jpg"
                  alt={`${BUSINESS_NAME} showroom in Kolkata`}
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 430px"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-white/60 bg-white/90 p-4 shadow-lg backdrop-blur">
              <p className="text-base font-semibold text-neutral-950">
                {BUSINESS_NAME}
              </p>
              <p className="mt-1 text-sm leading-5 text-neutral-600">
                Wedding invitation card manufacturer in Kolkata.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Map Section */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="min-w-0 rounded-3xl border border-amber-100 bg-white p-5 shadow-sm sm:p-8">
          <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
            <div className="min-w-0">
              <p className="text-base font-semibold uppercase tracking-[0.1em] text-amber-700">
                Find Us
              </p>

              <h2 className="mt-3 font-serif text-3xl font-semibold text-neutral-950">
                Easy to reach from Canning Street, Kolkata.
              </h2>

              <p className="mt-4 text-base leading-8 text-neutral-700">
                You can visit our showroom for catalog viewing, product
                selection and bulk order discussion.
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 p-5">
              <p className="text-base font-semibold text-neutral-950">
                Showroom Details
              </p>

              <div className="mt-4 space-y-3 text-base leading-6 text-neutral-700">
                <p>
                  <span className="font-semibold text-neutral-950">
                    Business:
                  </span>{" "}
                  {BUSINESS_NAME}
                </p>
                <p>
                  <span className="font-semibold text-neutral-950">
                    Location:
                  </span>{" "}
                  {BUSINESS_ADDRESS_TEXT}
                </p>
                <p>
                  <span className="font-semibold text-neutral-950">
                    Contact:
                  </span>{" "}
                  +91 7044815488
                </p>
              </div>

              <Link
                href="/contact"
                className="mt-6 inline-flex rounded-full bg-neutral-950 px-5 py-3 text-base font-semibold text-white transition hover:bg-amber-800"
              >
                Send Enquiry
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
