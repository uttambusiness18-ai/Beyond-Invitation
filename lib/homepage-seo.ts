import type { Metadata } from "next";
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site-config";

export const HOMEPAGE_TITLE =
  "Wedding Card Manufacturer in Kolkata | Beyond Invitation";
export const HOMEPAGE_DESCRIPTION = SITE_DESCRIPTION;

// A static landscape preview uses the real AC-623 photo without cropping it.
// Metadata and image generation do not require a catalogue database read.
export const HOMEPAGE_SOCIAL_IMAGE = {
  url: siteUrl("/social/homepage"),
  width: 1200,
  height: 630,
  alt: "Beyond Invitation, wedding card manufacturer in Kolkata, featuring invitation AC-623",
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
