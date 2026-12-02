/** Keep catalogue titles unchanged while showing their Print Name in brackets. */
export function formatProductName(name: string, printName?: string | null): string {
  const title = name.trim();
  const suffix = printName?.trim();
  if (!suffix || title === suffix || title.endsWith(`(${suffix})`)) return title;
  return title ? `${title} (${suffix})` : `(${suffix})`;
}

const PRODUCT_KIND_LABELS: Record<string, string> = {
  "hindu wedding card": "Hindu wedding invitation card",
  "muslim wedding card": "Muslim wedding invitation card",
  "christian wedding card": "Christian wedding invitation card",
  bengali: "Bengali wedding invitation card",
  "wedding card": "Wedding invitation card",
  "wedding cards": "Wedding invitation card",
  "wedding box": "Wedding invitation box",
  "potli bag": "Potli bag",
  "potli bags": "Potli bag",
  "shagun envelope": "Shagun envelope",
  "shagun envelopes": "Shagun envelope",
  "sagun envelopes": "Shagun envelope",
  envelopes: "Envelope",
};

// Editorial fallback from this design's existing public catalogue description:
// ivory white, gold, soft blush pink and floral artwork. No paper type is supplied.
// A descriptive Web Title always takes precedence over this fallback.
const DESCRIPTIVE_DESIGN_TITLES: Record<string, string> = {
  "414040": "Ivory White, Gold and Blush Pink Floral Wedding Invitation",
};

function productKindLabel(value?: string | null): string | undefined {
  const key = value?.trim().toLowerCase() ?? "";
  return Object.prototype.hasOwnProperty.call(PRODUCT_KIND_LABELS, key)
    ? PRODUCT_KIND_LABELS[key]
    : undefined;
}

/** Resolve bare identifiers once, before listings discard the catalogue details. */
export function catalogProductName(product: {
  name: string;
  designNo: string;
  itemCode?: string | null;
  subject?: string | null;
  itemCategory?: string | null;
}): string {
  const name = product.name.trim();
  const code = name || product.designNo.trim();
  const knownCodes = [product.designNo, product.itemCode]
    .map((value) => value?.trim().toLowerCase())
    .filter(Boolean);
  const isCode = /^\d+$/.test(code) ||
    (/^(?=.*\d)[a-z\d._/-]+$/i.test(code) && knownCodes.includes(code.toLowerCase()));
  if (!isCode) return name;

  const title = (code === product.designNo.trim() ? DESCRIPTIVE_DESIGN_TITLES[code] : undefined) ||
    productKindLabel(product.subject) || productKindLabel(product.itemCategory);
  return title ? `${title} (${code})` : code;
}

/** Give code-only catalogue names context without changing their visible titles. */
export function productImageAlt(title: string, description?: string | null, itemCode?: string | null): string {
  const name = title.trim();
  const isKnownCode = name === itemCode?.trim() && /^(?=.*\d)[a-z\d._/-]+$/i.test(name);
  if (!/^\d+$/.test(name) && !isKnownCode) return title;

  const text = (description ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  const sentence = text.match(/^.*?(?:[.!?](?:\s|$)|$)/)?.[0].trim() ?? "";
  if (!sentence) return title;
  const summary = sentence.length > 140
    ? `${sentence.slice(0, 137).replace(/\s+\S*$/, "")}...`
    : sentence;
  return `${summary} (${title})`;
}
