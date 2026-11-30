import type { MerchantProductSnapshot } from "@/lib/channels/core/types";

export const EDITABLE_FIELDS = ["title", "description", "googleProductCategory", "productType", "brand", "mpn", "gtin", "color", "material", "customLabel0", "customLabel1", "customLabel2", "customLabel3", "customLabel4", "size", "pattern", "ageGroup", "gender", "condition"] as const;
export type EditableField = typeof EDITABLE_FIELDS[number];
export type DraftValues = Record<EditableField, string>;
export type DraftChanges = Partial<DraftValues>;
export interface ValidationIssue { field: EditableField; message: string }
export interface MerchantDraft {
  version: 1;
  productName: string;
  base: DraftValues;
  changes: DraftChanges;
  updatedAt: string;
  validation: ValidationIssue[];
}
export const FIELD_LABELS: Record<EditableField, string> = {
  title: "Title", description: "Description", googleProductCategory: "Google category", productType: "Product type",
  brand: "Brand", mpn: "MPN", gtin: "GTIN", color: "Colour", material: "Material",
  customLabel0: "Custom label 0", customLabel1: "Custom label 1", customLabel2: "Custom label 2", customLabel3: "Custom label 3", customLabel4: "Custom label 4",
  size: "Size", pattern: "Pattern", ageGroup: "Age group", gender: "Gender", condition: "Condition",
};
const LIMITS: Record<EditableField, number> = {
  title: 150, description: 5000, googleProductCategory: 750, productType: 3754,
  brand: 70, mpn: 70, gtin: 149, color: 100, material: 200,
  customLabel0: 100, customLabel1: 100, customLabel2: 100, customLabel3: 100, customLabel4: 100,
  size: 1009, pattern: 100, ageGroup: 30, gender: 30, condition: 30,
};
const enumValues: Partial<Record<EditableField, string[]>> = {
  ageGroup: ["adult", "kids", "toddler", "infant", "newborn"],
  gender: ["male", "female", "unisex"], condition: ["new", "used", "refurbished"],
};
const normalize = (value: string) => value.replace(/\r\n?/g, "\n").trim();
const enumValue = (value: string | null | undefined) => !value || value.endsWith("_UNSPECIFIED") ? "" : value.toLowerCase();

export function getCurrentValues(product: MerchantProductSnapshot): DraftValues {
  const a = product.attributes;
  return {
    title: product.title ?? "", description: product.description ?? "", googleProductCategory: product.googleProductCategory ?? "",
    productType: product.productTypes.join("\n"), brand: a?.brand ?? "", mpn: a?.mpn ?? "", gtin: a?.gtins.join("\n") ?? "",
    color: a?.color ?? "", material: a?.material ?? "", customLabel0: a?.customLabels[0] ?? "", customLabel1: a?.customLabels[1] ?? "",
    customLabel2: a?.customLabels[2] ?? "", customLabel3: a?.customLabels[3] ?? "", customLabel4: a?.customLabels[4] ?? "",
    size: a?.sizes.join("\n") ?? "", pattern: a?.pattern ?? "", ageGroup: enumValue(a?.ageGroup), gender: enumValue(a?.gender), condition: enumValue(a?.condition),
  };
}

export function getProposedValues(product: MerchantProductSnapshot, draft?: MerchantDraft): DraftValues {
  const values = getCurrentValues(product);
  if (draft?.productName === product.name) {
    for (const field of EDITABLE_FIELDS) if (typeof draft.changes[field] === "string") values[field] = draft.changes[field]!;
  }
  return values;
}

function validGtin(value: string): boolean {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^0+$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === check;
}

/** Validates only changed fields: missing upstream facts are not invented or silently required. */
export function validateDraftChanges(changes: DraftChanges): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [{ field: "title", message: "Draft changes must be a field/value object." }];
  for (const [key, raw] of Object.entries(changes)) {
    if (!EDITABLE_FIELDS.includes(key as EditableField)) { issues.push({ field: "title", message: `Unsupported draft attribute: ${key}.` }); continue; }
    const field = key as EditableField;
    const fail = (message: string) => issues.push({ field, message });
    if (typeof raw !== "string") { fail(`${FIELD_LABELS[field]} must be text.`); continue; }
    const value = normalize(raw);
    if ([...value].length > LIMITS[field]) fail(`${FIELD_LABELS[field]} exceeds ${LIMITS[field]} characters.`);
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) fail("Remove control characters.");
    if (/<\/?[a-z][^>]*>/i.test(value)) fail("Use plain text rather than HTML markup.");
    if ((field === "title" || field === "description") && !value) fail(`${FIELD_LABELS[field]} cannot be cleared.`);
    if (field !== "description" && !["gtin", "productType", "size"].includes(field) && /[\r\n\t]/.test(value)) fail("Use a single line for this attribute.");
    if (enumValues[field] && value && !enumValues[field]!.includes(value.toLowerCase())) fail(`Use ${enumValues[field]!.join(", ")} or leave blank.`);
    if (field === "gtin" && value) {
      const gtins = value.split("\n").map((gtin) => gtin.trim());
      if (gtins.length > 10 || gtins.some((gtin) => !validGtin(gtin)) || new Set(gtins).size !== gtins.length) fail("Use up to 10 unique, manufacturer-assigned GTINs with valid check digits, one per line. Never invent a GTIN.");
    }
    if (field === "productType" && value) {
      const types = value.split("\n");
      if (types.length > 5 || types.some((type) => !type.trim() || [...type].length > 750)) fail("Use up to 5 product types, one per line, with at most 750 characters each.");
    }
    if (field === "size" && value && (value.split("\n").length > 10 || value.split("\n").some((size) => !size.trim() || [...size].length > 100))) fail("Use up to 10 sizes, one per line, with at most 100 characters each.");
    if (field === "googleProductCategory" && /^\d+$/.test(value) && Number(value) < 1) fail("Use a positive Google category ID or a category path.");
  }
  return issues;
}

export function createDraft(product: MerchantProductSnapshot, values: DraftValues): MerchantDraft | null {
  const base = getCurrentValues(product);
  const changes: DraftChanges = {};
  for (const field of EDITABLE_FIELDS) {
    if (typeof values[field] !== "string") throw new Error(`Invalid ${FIELD_LABELS[field]} value.`);
    let value = normalize(values[field]);
    if (enumValues[field]) value = value.toLowerCase();
    if (value !== normalize(base[field])) changes[field] = value;
  }
  if (!Object.keys(changes).length) return null;
  return { version: 1, productName: product.name, base, changes, updatedAt: new Date().toISOString(), validation: validateDraftChanges(changes) };
}

export function getDraftStatus(product: MerchantProductSnapshot, draft?: MerchantDraft): "unchanged" | "edited" | "stale" | "invalid" {
  if (!draft || draft.productName !== product.name || !Object.keys(draft.changes).length) return "unchanged";
  if (validateDraftChanges(draft.changes).length) return "invalid";
  const current = getCurrentValues(product);
  if (EDITABLE_FIELDS.some((field) => draft.changes[field] !== undefined && current[field] !== draft.base[field])) return "stale";
  return "edited";
}

export type BulkOperation =
  | { kind: "findReplace"; field: "title" | "description"; find: string; replace: string; caseSensitive?: boolean }
  | { kind: "prefix" | "suffix"; value: string }
  | { kind: "set"; field: EditableField; value: string }
  | { kind: "clear"; fields: EditableField[] }
  | { kind: "reset" };
export interface BulkPreview {
  changes: { productName: string; before: DraftValues; after: DraftValues; draft: MerchantDraft | null }[];
  rejected: { productName: string; issues: ValidationIssue[] }[];
  unchanged: number;
}

export function previewBulkChanges(products: MerchantProductSnapshot[], drafts: Record<string, MerchantDraft>, operation: BulkOperation): BulkPreview {
  if (operation.kind === "findReplace" && !operation.find) throw new Error("Enter text to find before previewing changes.");
  if (operation.kind === "clear" && operation.fields.some((field) => ["title", "description"].includes(field))) throw new Error("Only optional attributes can be cleared.");
  const result: BulkPreview = { changes: [], rejected: [], unchanged: 0 };
  const seen = new Set<string>();
  for (const product of products) {
    if (seen.has(product.name)) throw new Error("The selection contains duplicate Merchant identities.");
    seen.add(product.name);
    const existing = drafts[product.name];
    const before = getProposedValues(product, existing);
    const after = operation.kind === "reset" ? getCurrentValues(product) : { ...before };
    if (operation.kind === "prefix") after.title = operation.value + after.title;
    if (operation.kind === "suffix") after.title += operation.value;
    if (operation.kind === "set") after[operation.field] = operation.value;
    if (operation.kind === "clear") for (const field of operation.fields) after[field] = "";
    if (operation.kind === "findReplace") {
      const expression = operation.find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      after[operation.field] = after[operation.field].replace(new RegExp(expression, operation.caseSensitive ? "g" : "gi"), () => operation.replace);
    }
    // Keep an untouched stale draft rather than silently rebasing it through a bulk action.
    if (operation.kind !== "reset" && getDraftStatus(product, existing) === "stale") {
      result.rejected.push({ productName: product.name, issues: [{ field: "title", message: "Google values changed since this draft. Review and save the individual draft first." }] });
      continue;
    }
    const draft = operation.kind === "reset" ? null : createDraft(product, after);
    if (draft?.validation.length) { result.rejected.push({ productName: product.name, issues: draft.validation }); continue; }
    const normalizedAfter = draft ? getProposedValues(product, draft) : getCurrentValues(product);
    if (EDITABLE_FIELDS.every((field) => before[field] === normalizedAfter[field]) && !(operation.kind === "reset" && existing)) { result.unchanged++; continue; }
    result.changes.push({ productName: product.name, before, after: normalizedAfter, draft });
  }
  return result;
}
