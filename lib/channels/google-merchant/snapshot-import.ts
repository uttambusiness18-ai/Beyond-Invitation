import type { MerchantProductSnapshot, MerchantSnapshot, ProductMapping } from "@/lib/channels/core/types";
import { normalizeMerchantProduct } from "./mapper";

function invalid(): never { throw new Error("This is not a valid complete Merchant snapshot. Export a new snapshot with the local retrieval command."); }
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : invalid();
}
function text(value: unknown, nullable = false): string | null {
  if (nullable && value === null) return null;
  return typeof value === "string" && value.length <= 20000 ? value : invalid();
}
function date(value: unknown, nullable = false): string | null {
  const result = text(value, nullable);
  return result === null || Number.isFinite(Date.parse(result)) ? result : invalid();
}
function strings(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string") || value.length > 10000) invalid();
  return value as string[];
}
function mapping(value: unknown): ProductMapping {
  const raw = object(value);
  if (!["matched", "unmatched", "ambiguous"].includes(raw.status as string)) invalid();
  const id = text(raw.internalProductId, true);
  if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) invalid();
  const candidates = strings(raw.candidateIds);
  if (candidates.some((candidate) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidate))) invalid();
  if (raw.status === "matched" && (!id || !candidates.includes(id))) invalid();
  if (raw.status !== "matched" && id !== null) invalid();
  return { status: raw.status as ProductMapping["status"], internalProductId: id, designNumber: text(raw.designNumber, true), candidateIds: candidates, evidence: strings(raw.evidence) };
}

/** Reads a CLI result in the browser. It never submits this file to a server or writes live data. */
export function validateSnapshotImport(input: unknown): MerchantSnapshot {
  const envelope = object(input);
  if (envelope.format !== "beyond-invitation-merchant-snapshot" || envelope.version !== 1 || envelope.mode !== "live") invalid();
  const snapshot = object(envelope.snapshot);
  const account = object(snapshot.account);
  if (typeof account.accountId !== "string" || !/^\d{1,30}$/.test(account.accountId) || account.name !== `accounts/${account.accountId}`) invalid();
  if (!Array.isArray(snapshot.products) || snapshot.products.length > 10000 || !Array.isArray(snapshot.dataSources) || snapshot.dataSources.length > 100) invalid();
  const names = new Set<string>();
  const products = snapshot.products.map((value): MerchantProductSnapshot => {
    const raw = object(value);
    if (typeof raw.name !== "string" || names.has(raw.name) || raw.name.length > 4096) invalid();
    names.add(raw.name);
    const attributes = raw.attributes === undefined ? {} : object(raw.attributes);
    if (attributes.customLabels !== undefined && (!Array.isArray(attributes.customLabels) || attributes.customLabels.length !== 5)) invalid();
    if (!Array.isArray(raw.destinations) || !Array.isArray(raw.issues)) invalid();
    const normalized = normalizeMerchantProduct({
      ...raw,
      productAttributes: {
        title: raw.title, description: raw.description, price: raw.price, availability: raw.availability,
        productTypes: raw.productTypes, googleProductCategory: raw.googleProductCategory, link: raw.link, imageLink: raw.imageLink,
        brand: attributes.brand, mpn: attributes.mpn, gtins: attributes.gtins, color: attributes.color, material: attributes.material,
        sizes: attributes.sizes, pattern: attributes.pattern, ageGroup: attributes.ageGroup, gender: attributes.gender, condition: attributes.condition,
        ...Object.fromEntries([0, 1, 2, 3, 4].map((index) => [`customLabel${index}`, (attributes.customLabels as unknown[] | undefined)?.[index]])),
      },
      productStatus: { destinationStatuses: raw.destinations, itemLevelIssues: raw.issues },
    }, account.accountId as string, date(raw.retrievedAt)!);
    normalized.mapping = mapping(raw.mapping);
    return normalized;
  });
  const sourceNames = new Set<string>();
  const dataSources = snapshot.dataSources.map((value) => {
    const source = object(value);
    const name = text(source.name)!;
    if (!new RegExp(`^accounts/${account.accountId}/dataSources/\\d+$`).test(name) || sourceNames.has(name)) invalid();
    sourceNames.add(name);
    const countries = strings(source.countries);
    if (countries.some((country) => !/^[A-Z]{2}$/.test(country))) invalid();
    const dataSourceId = text(source.dataSourceId, true);
    if (dataSourceId !== null && dataSourceId !== name.split("/").pop()) invalid();
    return { name, dataSourceId, displayName: text(source.displayName, true), input: text(source.input, true), feedLabel: text(source.feedLabel, true), contentLanguage: text(source.contentLanguage, true), countries };
  });
  const run = object(snapshot.lastRun);
  if (run.status !== "complete" || snapshot.lastError !== null) invalid();
  return {
    account: { name: account.name as string, accountId: account.accountId, accountName: text(account.accountName, true), timeZone: text(account.timeZone, true), languageCode: text(account.languageCode, true) },
    products, dataSources, lastSuccessAt: date(snapshot.lastSuccessAt), lastError: null,
    lastRun: { status: "complete", startedAt: date(run.startedAt)!, completedAt: date(run.completedAt)! },
  };
}
