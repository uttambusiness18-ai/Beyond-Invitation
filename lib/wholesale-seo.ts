import type { Metadata } from "next";
import { getBusinessIdentity } from "@/lib/business-schema";
import { getSiteUrl, SITE_NAME, siteUrl } from "@/lib/site-config";
import { WHOLESALE_IMAGE } from "@/lib/wholesale-content";

export const WHOLESALE_TITLE =
  "Wholesale Wedding Cards in Kolkata | Beyond Invitation";
export const WHOLESALE_DESCRIPTION =
  "Source wholesale wedding invitation cards from Beyond Invitation, a Kolkata manufacturer with 65+ years of experience. Enquire for trade prices and sample kits.";

export function getWholesaleMetadata(): Metadata {
  const url = siteUrl("/wholesale");
  const robots = {
    index: true,
    follow: true,
    "max-image-preview": "large" as const,
    "max-snippet": -1,
    "max-video-preview": -1,
  };

  return {
    title: { absolute: WHOLESALE_TITLE },
    description: WHOLESALE_DESCRIPTION,
    keywords: null,
    alternates: { canonical: url },
    openGraph: {
      title: WHOLESALE_TITLE,
      description: WHOLESALE_DESCRIPTION,
      url,
      siteName: SITE_NAME,
      locale: "en_IN",
      type: "website",
      images: [WHOLESALE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: WHOLESALE_TITLE,
      description: WHOLESALE_DESCRIPTION,
      images: [WHOLESALE_IMAGE],
    },
    robots: { ...robots, googleBot: robots },
  };
}

export function getWholesaleStructuredData() {
  const url = siteUrl("/wholesale");
  const root = getSiteUrl();
  const business = getBusinessIdentity();

  return {
    "@context": "https://schema.org",
    "@graph": [
      business,
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: WHOLESALE_TITLE,
        description: WHOLESALE_DESCRIPTION,
        inLanguage: "en-IN",
        isPartOf: { "@id": `${root}/#website` },
        publisher: { "@id": `${root}/#organization` },
        about: { "@id": business["@id"] },
        mainEntity: { "@id": `${url}#wholesale-supply` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: WHOLESALE_IMAGE.url,
          width: WHOLESALE_IMAGE.width,
          height: WHOLESALE_IMAGE.height,
          caption: WHOLESALE_IMAGE.alt,
        },
      },
      {
        "@type": "Service",
        "@id": `${url}#wholesale-supply`,
        name: "Wholesale wedding invitation cards",
        serviceType: "Wholesale wedding invitation card supply",
        description:
          "Wedding card wholesale for dealers, retailers and resellers. Enquire about designs, quantities, availability and chargeable sample kits.",
        url,
        provider: { "@id": business["@id"] },
        audience: {
          "@type": "BusinessAudience",
          audienceType: "Wholesalers, dealers, retailers and resellers",
        },
        mainEntityOfPage: { "@id": `${url}#webpage` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${root}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Wholesale & Trade",
            item: url,
          },
        ],
      },
    ],
  };
}
