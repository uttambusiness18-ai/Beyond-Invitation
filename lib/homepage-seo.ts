import type { Metadata } from "next";
import { getSiteUrl, SITE_NAME } from "@/lib/site-config";

export const HOMEPAGE_TITLE = "Wedding Cards in Kolkata | Beyond Invitation";
export const HOMEPAGE_DESCRIPTION =
  "Explore Bengali, traditional and designer wedding cards, shagun envelopes and wedding stationery at Beyond Invitation, Kolkata. Delivery across India.";

// Retain the verified public photo already used by the homepage until a branded
// sharing image is supplied. Metadata must not wait for a catalogue database read.
export const HOMEPAGE_SOCIAL_IMAGE = {
  url: "https://ldjcivtrbmxmkemjqqdi.supabase.co/storage/v1/object/public/item_images/gallery/AC-623-Aakarshak/1792749456800_AC-623-Aakarshak-1.jpg",
  width: 3468,
  height: 4624,
  alt: "Cream Square Indian Wedding Invitation Card with Royal Couple and Palace Illustration (AC-623)",
};

export function getHomepageMetadata(): Metadata {
  const url = `${getSiteUrl()}/`;
  return {
    // All homepage URLs are absolute. Clearing the inherited base also avoids
    // Next 15 stripping the root slash from og:url during URL resolution.
    metadataBase: null,
    // Bypass the root title template on this page only.
    title: { absolute: HOMEPAGE_TITLE },
    description: HOMEPAGE_DESCRIPTION,
    // Explicitly clear the layout's inherited keywords.
    keywords: null,
    alternates: { canonical: url },
    openGraph: {
      title: HOMEPAGE_TITLE,
      description: HOMEPAGE_DESCRIPTION,
      url,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_IN",
      images: [HOMEPAGE_SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: HOMEPAGE_TITLE,
      description: HOMEPAGE_DESCRIPTION,
      images: [HOMEPAGE_SOCIAL_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}
