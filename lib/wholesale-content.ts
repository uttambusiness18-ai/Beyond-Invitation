export const WHOLESALE_ENQUIRY_URL = "https://forms.gle/YrepqxRnTTM55Vzy7";

export const WHOLESALE_IMAGE = {
  url: "https://res.cloudinary.com/ezm1daef/image/upload/v1796213168/Elegant_Wedding_Invitation_Showcase.png",
  width: 2149,
  height: 732,
  alt: "An assortment of floral and traditional Indian wedding invitations displayed with flowers and brass accents.",
} as const;

export const WHOLESALE_FAQS = [
  {
    question: "Who can enquire about wholesale wedding cards?",
    answer:
      "Wholesalers, wedding card dealers, retailers and resellers can enquire about sourcing invitations for their business. Share your business details and the products you would like to stock through our trade enquiry form.",
  },
  {
    question: "How do I request wholesale prices and a quote?",
    answer:
      "Browse the catalogue and note the design names or product codes, quantities and delivery location. Send these details through the enquiry form or WhatsApp so our team can discuss pricing and availability for your requirements.",
  },
  {
    question: "Can I request a wedding card sample kit?",
    answer:
      "Yes. Request a sample kit through our enquiry form or WhatsApp. Kits are chargeable and yours to keep. Ask our team for the kit contents and cost before confirming your request.",
  },
  {
    question: "What quantity should I order, and when can it be dispatched?",
    answer:
      "Include your intended quantities and required date in your enquiry. Our team can confirm the minimum order requirements, stock availability and dispatch schedule for your selected designs before you place an order.",
  },
  {
    question: "Where is Beyond Invitation based?",
    answer:
      "Beyond Invitation is a brand of Bharat Agency Wedding Cards Pvt. Ltd., a wedding invitation card manufacturer in Kolkata with 65+ years of experience. Our showroom is at 8, Jackson Lane, Canning Street, Kolkata 700001.",
  },
] as const;

export const WHOLESALE_COLLECTIONS = [
  { label: "Wedding invitation cards", href: "/wedding-cards" },
  { label: "Bengali wedding cards", href: "/collections/wedding-card-bengali" },
  { label: "Hindu wedding cards", href: "/collections/wedding-card-hindu" },
  { label: "Muslim wedding cards", href: "/collections/wedding-card-muslim" },
  {
    label: "Christian wedding cards",
    href: "/collections/wedding-card-christian",
  },
  { label: "Wedding invitation boxes", href: "/wedding-boxes" },
] as const;
