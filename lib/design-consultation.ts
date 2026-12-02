export const DESIGN_CONSULTATION_REQUIREMENT = "Design Consultation";

export type ConsultationProduct = {
  slug: string;
  name: string;
  designNo: string;
  subject: string;
};

export type ConsultationDetails = {
  product: ConsultationProduct;
  notes: string;
};

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function productText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`The product ${label} is missing or invalid. Refresh the product page and try again.`);
  }
  return value.trim();
}

export function validateConsultationDetails(input: unknown): ConsultationDetails {
  const value = record(input);
  const product = record(value?.product);
  if (!value || !product) throw new Error("Choose a product before requesting a design consultation.");
  const slug = productText(product.slug, "reference", 200);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(slug)) {
    throw new Error("The product reference is invalid. Refresh the product page and try again.");
  }
  const name = productText(product.name, "name", 240);
  const designNo = productText(product.designNo, "design number", 100);
  const subject = productText(product.subject, "category", 100);
  const notes = value.notes == null ? "" : typeof value.notes === "string" ? value.notes.trim() : null;
  if (notes === null || notes.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(notes)) {
    throw new Error("Keep your consultation notes to 1,000 characters.");
  }
  return { product: { slug, name, designNo, subject }, notes };
}

/** Store a readable, bounded product context alongside the customer's callback notes. */
export function buildConsultationMessage(input: ConsultationDetails): string {
  const details = validateConsultationDetails(input);
  const message = [
    "Design consultation request",
    `Product: ${details.product.name}`,
    `Design no: ${details.product.designNo}`,
    `Product category: ${details.product.subject}`,
    `Product page: /products/${details.product.slug}`,
    ...(details.notes ? ["", "Customer notes:", details.notes] : []),
  ].join("\n");
  if (message.length > 2000) throw new Error("Shorten your consultation notes and try again.");
  return message;
}
