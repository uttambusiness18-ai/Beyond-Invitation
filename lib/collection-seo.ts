import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, getSiteUrl, SITE_NAME, siteUrl } from "@/lib/site-config";

type CollectionImage = { url: string; alt: string; width?: number; height?: number };

/** Collection titles exclude the brand; this helper supplies it exactly once. */
export function getCollectionMetadata({
  title,
  description,
  path,
  pageNumber = 1,
  images = [],
}: {
  title: string;
  description: string;
  path: string;
  pageNumber?: number;
  images?: CollectionImage[];
}): Metadata {
  const fullTitle = `${title}${pageNumber > 1 ? ` – Page ${pageNumber}` : ""} | ${SITE_NAME}`;
  const url = siteUrl(pageNumber > 1 ? `${path}?page=${pageNumber}` : path);
  const sharingImages = images.length
    ? images.map((image) => ({ ...image, url: siteUrl(image.url) }))
    : [{ url: siteUrl(DEFAULT_OG_IMAGE), alt: SITE_NAME }];
  const directives = {
    index: true,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large" as const,
    "max-snippet": -1,
  };

  return {
    metadataBase: new URL(getSiteUrl()),
    title: { absolute: fullTitle },
    description,
    keywords: null,
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_IN",
      images: sharingImages,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: sharingImages,
    },
    robots: { ...directives, googleBot: directives },
  };
}
