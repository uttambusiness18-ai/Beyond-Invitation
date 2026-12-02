import {
  getProductQuantityRules,
  POTLI_BAG_MIN_ORDER_QUANTITY,
  WEDDING_BOX_MIN_ORDER_QUANTITY,
} from "@/lib/product-quantity";

export type ProductFaqItem = {
  question: string;
  answer: string;
  links?: readonly { label: string; href: string }[];
};

const weddingCardQuantity = getProductQuantityRules({ subject: "Wedding Card" });

// Keep these answers aligned with lib/faq.ts, the product quantity rules and
// the published shipping/refund policies. Design-specific services require
// confirmation; the catalogue does not promise recycled paper or every script.
export const PRODUCT_FAQS: readonly ProductFaqItem[] = [
  {
    question: "How far in advance should I order my wedding invitation cards?",
    answer:
      "Start once your event details and invitation quantity are settled, leaving time for proof approval, printing, delivery and distributing your invitations. During peak season, allow 10–12 days after approval of the printing matter, plus courier transit. Share your event date, design and quantity with our team to confirm a suitable schedule before ordering.",
    links: [{ label: "Confirm your order timeline", href: "/contact" }],
  },
  {
    question: "Do I need one invitation per guest or one per household?",
    answer:
      "As a planning guide, one invitation per household or couple is usually enough when they are invited together. Count separate invitations for guests you want to address individually, then allow a few extras for keepsakes and additions to your guest list. Use this invitation count, rather than the total number of guests, when choosing your quantity.",
  },
  {
    question: "Can I order more invitation cards later if I run out?",
    answer:
      "Contact our team with your original design or order reference and the extra quantity you need. We will need to confirm current availability, the applicable minimum quantity, printing costs and delivery timing before a further order. Including a few spare invitations in your initial quantity can help you avoid a last-minute reorder.",
    links: [{ label: "Ask about an additional order", href: "/contact" }],
  },
  {
    question: "What if my wedding date or venue changes after I've placed my order?",
    answer:
      "Contact our team immediately with your order reference and the corrected details. We will check the order's progress and confirm whether any changes are possible and what they would cost. Under our refund policy, printed or specially manufactured orders cannot be cancelled, returned, refunded or exchanged because your event details have changed.",
    links: [
      { label: "Contact our team", href: "/contact" },
      { label: "Read the refund policy", href: "/refund-policy" },
    ],
  },
  {
    question: "Do you offer eco-friendly or recycled paper wedding invitations?",
    answer:
      "Paper and material specifications vary by design. Contact our team with the invitation you like and your recycled-paper or other material requirements so we can confirm the available options and specifications before you order.",
    links: [{ label: "Ask about paper options", href: "/contact" }],
  },
  {
    question: "How long do printing and shipping take?",
    answer:
      "Our shipping policy lists 3–4 days for our manufactured cards without printing. Printing requires additional time; during peak season, allow 10–12 days after approval of the printing matter, while off-season printing may be completed earlier. Courier transit varies by location, and orders are processed and dispatched on business days, excluding Sundays and public holidays.",
    links: [{ label: "View the shipping policy", href: "/shipping-policy" }],
  },
  {
    question: "Can I get a physical sample before placing my full order?",
    answer:
      "You can compare physical wedding card samples, materials, printing and finishes at our Kolkata showroom. If you cannot visit, contact us with your chosen design to discuss the sample or preview options available before placing your full order.",
    links: [
      { label: "Visit our showroom", href: "/visit-us" },
      { label: "Ask about a sample", href: "/contact" },
    ],
  },
  {
    question: "Is there a minimum order quantity for wedding invitations?",
    answer:
      `Wedding invitation cards start at ${weddingCardQuantity.minimum} pieces, with additional quantities in steps of ${weddingCardQuantity.step}. Wedding boxes start at ${WEDDING_BOX_MIN_ORDER_QUANTITY} pieces and Potli Bags at ${POTLI_BAG_MIN_ORDER_QUANTITY}. The quantity selector on each product page shows the minimum and increments that apply to that product.`,
  },
  {
    question: "Can I get matching thank-you cards, RSVP cards, and other stationery?",
    answer:
      "Ask our team whether matching thank-you cards, RSVP cards or other stationery can be supplied for your selected invitation design. Share the design reference, quantities, wording and any artwork so we can confirm the available options, pricing and time required.",
    links: [{ label: "Discuss matching stationery", href: "/contact" }],
  },
  {
    question: "Do you support multiple languages or scripts on the same invitation card?",
    answer:
      "Share your selected design, preferred languages or scripts and exact wording with our team before ordering. We will confirm the available personalisation and printing options, along with any additional cost or time. Review all names, event details and scripts carefully when approving your final printing proof.",
    links: [{ label: "Discuss your invitation wording", href: "/contact" }],
  },
];

/** Retain collection-specific answers after the shared questions, without repeats. */
export function mergeProductFaqs(
  items: readonly ProductFaqItem[] = [],
): readonly ProductFaqItem[] {
  const seen = new Set<string>();
  return [...PRODUCT_FAQS, ...items].filter((item) => {
    const key = item.question.trim().replace(/\s+/g, " ").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
