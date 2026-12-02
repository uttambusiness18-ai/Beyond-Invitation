import { SHAGUN_ENVELOPES_ENABLED } from "@/lib/storefront-availability";

const DEFAULT_SITE_URL = "https://www.beyondinvitation.co.in";

function normalizeUrl(value?: string | null) {
  const clean = (value || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/$/, "");

  if (!clean) return "";

  if (/^[a-z][a-z\d+.-]*:/i.test(clean) && !/^https?:\/\//i.test(clean))
    return "";

  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }

  return `https://${clean}`;
}

export const SITE_NAME = "Beyond Invitation";
export const BUSINESS_NAME =
  "Beyond Invitation (A brand of Bharat Agency Wedding Cards Pvt Ltd)";
export const LEGAL_COMPANY_NAME = "Bharat Agency Wedding Cards Pvt. Ltd.";
export const BUSINESS_DESCRIPTION = `${BUSINESS_NAME} is a wedding invitation card manufacturer based in Kolkata.`;
export const BRAND_LOGO = {
  src: "https://res.cloudinary.com/ezm1daef/image/upload/v1796215793/Beyond_Invitation_Brand_Lockup_1.png",
  width: 1448,
  height: 1086,
} as const;
export const DEFAULT_OG_IMAGE = BRAND_LOGO.src;
export const BUSINESS_IMAGE = "/visit-us/bharat-agency-storefront.jpg";

export const CONTACT = {
  whatsappNumber: "917044815488",
  displayPhone: "+91 70448 15488",
  landline: "033-22428918",
  email: "contact@khushionline.net",
  instagram: "https://www.instagram.com/beyond_invitationofficial/",
  instagramHandle: "@beyond_invitationofficial",
  facebook: "https://www.facebook.com/beyondinvitationofficial",
  youtube: "https://www.youtube.com/@BeyondInvitation",
  threads: "https://www.threads.com/@beyond_invitationofficial",
  googleMaps: "https://share.google/OGSfid2VgyLRllfAo",
} as const;

export const SITE_DESCRIPTION = `${BUSINESS_NAME}. Wedding invitation card manufacturer in Kolkata. Delivery across India.`;

export const PRIMARY_KEYWORDS = [
  "wedding cards",
  "wedding card",
  "wedding cards Kolkata",
  "wedding invitation cards",
  "wedding invitation cards Kolkata",
  "wedding cards online India",
  "Indian wedding cards",
  "Hindu wedding cards",
  "Muslim wedding cards",
  "Christian wedding cards",
  "premium wedding cards",
  "invitation printing Kolkata",
  ...(SHAGUN_ENVELOPES_ENABLED ? ["shagun envelopes"] : []),
  "shagun boxes",
  "Beyond Invitation",
];

export const BUSINESS_ADDRESS = {
  streetAddress: "8, Jackson Lane, Canning Street",
  addressLocality: "Kolkata",
  addressRegion: "West Bengal",
  postalCode: "700001",
  addressCountry: "IN",
};

export const BUSINESS_ADDRESS_TEXT = `${BUSINESS_ADDRESS.streetAddress}, ${BUSINESS_ADDRESS.addressLocality} - ${BUSINESS_ADDRESS.postalCode}`;

export function getSiteUrl(): string {
  // Deployment/preview hostnames must never become the canonical storefront.
  // Only an explicit public site setting can override the business domain.
  const configured = normalizeUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!configured) return DEFAULT_SITE_URL;
  try {
    const url = new URL(configured);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return DEFAULT_SITE_URL;
    }
    // Both production aliases resolve to the HTTPS WWW storefront. Keep custom
    // development origins usable without publishing an alternate business URL.
    if (
      ["beyondinvitation.co.in", "www.beyondinvitation.co.in"].includes(
        url.hostname,
      )
    ) {
      return DEFAULT_SITE_URL;
    }
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function siteUrl(path = "/") {
  const base = getSiteUrl();

  if (!path || path === "/") return base;

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
