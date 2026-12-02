import { getCollectionMetadata } from "@/lib/collection-seo";

export const SHAGUN_ENVELOPES_PATH = "/collections/shagun-envelopes";
export const SHAGUN_ENVELOPES_DESCRIPTION =
  "Explore designer shagun envelopes and money envelopes for weddings, festivals and special occasions at Beyond Invitation. Delivery across India.";

// Existing collection artwork, independent of catalogue order. Its real size is
// square; do not declare the recommended sharing dimensions for a different file.
export const SHAGUN_ENVELOPES_SOCIAL_IMAGE = {
  url: "/category/shagun-envelopes.png",
  width: 1254,
  height: 1254,
  alt: "Decorative ivory, red, pink and mint shagun envelopes with gold floral designs",
};

export function getShagunEnvelopesMetadata(pageNumber = 1) {
  return getCollectionMetadata({
    title: "Shagun Envelopes Online",
    description: SHAGUN_ENVELOPES_DESCRIPTION,
    path: SHAGUN_ENVELOPES_PATH,
    pageNumber,
    images: [SHAGUN_ENVELOPES_SOCIAL_IMAGE],
  });
}
