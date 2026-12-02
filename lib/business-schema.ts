import {
  BUSINESS_NAME,
  BUSINESS_DESCRIPTION,
  BUSINESS_IMAGE,
  BUSINESS_ADDRESS,
  CONTACT,
  DEFAULT_OG_IMAGE,
  BRAND_LOGO,
  LEGAL_COMPANY_NAME,
  SITE_NAME,
  getSiteUrl,
  siteUrl,
} from "@/lib/site-config";

function getBrandLogo() {
  return {
    "@type": "ImageObject",
    url: siteUrl(DEFAULT_OG_IMAGE),
    width: BRAND_LOGO.width,
    height: BRAND_LOGO.height,
  };
}

function getSocialProfiles() {
  return [
    CONTACT.instagram,
    CONTACT.facebook,
    CONTACT.youtube,
    CONTACT.threads,
  ];
}

export function getBrandIdentity() {
  return {
    "@type": "Brand",
    "@id": `${getSiteUrl()}/#brand`,
    name: SITE_NAME,
    description: BUSINESS_DESCRIPTION,
    url: `${getSiteUrl()}/`,
    logo: getBrandLogo(),
    sameAs: getSocialProfiles(),
  };
}

export function getOrganizationIdentity() {
  return {
    "@type": "Organization",
    "@id": `${getSiteUrl()}/#organization`,
    name: LEGAL_COMPANY_NAME,
    legalName: LEGAL_COMPANY_NAME,
    alternateName: "Bharat Agency",
    description: BUSINESS_DESCRIPTION,
    url: `${getSiteUrl()}/`,
    brand: { "@id": `${getSiteUrl()}/#brand` },
    telephone: CONTACT.displayPhone.replace(/\s/g, ""),
    email: CONTACT.email,
    address: { "@type": "PostalAddress", ...BUSINESS_ADDRESS },
  };
}

// Reuse the same identity for the showroom, product seller and blog publisher.
export function getBusinessIdentity() {
  return {
    "@type": "LocalBusiness",
    "@id": `${getSiteUrl()}/#localbusiness`,
    name: BUSINESS_NAME,
    alternateName: [SITE_NAME, "Bharat Agency", LEGAL_COMPANY_NAME],
    legalName: LEGAL_COMPANY_NAME,
    url: `${getSiteUrl()}/`,
    image: siteUrl(BUSINESS_IMAGE),
    description: BUSINESS_DESCRIPTION,
    logo: getBrandLogo(),
    brand: getBrandIdentity(),
    parentOrganization: getOrganizationIdentity(),
    telephone: CONTACT.displayPhone.replace(/\s/g, ""),
    email: CONTACT.email,
    address: { "@type": "PostalAddress", ...BUSINESS_ADDRESS },
    hasMap: CONTACT.googleMaps,
    sameAs: [CONTACT.googleMaps, ...getSocialProfiles()],
  };
}

/** Define each homepage entity once, using the same IDs as seller/contact data. */
export function getHomepageStructuredData(description: string) {
  const organization = getOrganizationIdentity();
  const brand = getBrandIdentity();
  const business = {
    ...getBusinessIdentity(),
    brand: { "@id": brand["@id"] },
    parentOrganization: { "@id": organization["@id"] },
    description,
    priceRange: "₹₹",
    areaServed: [
      { "@type": "City", name: "Kolkata" },
      { "@type": "Country", name: "India" },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      brand,
      business,
      {
        "@type": "WebSite",
        "@id": `${getSiteUrl()}/#website`,
        name: SITE_NAME,
        url: `${getSiteUrl()}/`,
        inLanguage: "en",
        publisher: { "@id": organization["@id"] },
        about: { "@id": brand["@id"] },
      },
    ],
  };
}
