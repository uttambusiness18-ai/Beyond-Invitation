import type { MerchantProductSnapshot } from "@/lib/channels/core/types";
import {
  EDITABLE_FIELDS,
  createDraft,
  getCurrentValues,
  getDraftStatus,
  getProposedValues,
  type DraftChanges,
  type DraftValues,
  type EditableField,
  type MerchantDraft,
} from "./drafts";

const CSV_FORMAT = "bi_merchant_drafts_v1_csv";
const EXCEL_FORMAT = "bi_merchant_drafts_v1_xlsx";
export const MAX_TRANSFER_BYTES = 10 * 1024 * 1024;
export const MAX_TRANSFER_ROWS = 10000;
const MAX_EXPANDED_BYTES = 50 * 1024 * 1024;
const MAX_CELL_LENGTH = 20000;

const IDENTITIES = ["merchant_account_id", "merchant_product_id", "offer_id", "content_language", "feed_label", "legacy_local", "internal_product_uuid", "design_number"] as const;
const REFERENCES = ["image_url", "retrieved_at"] as const;
const fieldName = (field: string) => field.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`).replace(/([a-z])(\d)/g, "$1_$2");
const currentColumn = (field: EditableField) => `current_${fieldName(field)}`;
const draftColumn = (field: EditableField) => `draft_${fieldName(field)}`;
export const TRANSFER_COLUMNS = ["format_version", ...IDENTITIES, ...REFERENCES, ...EDITABLE_FIELDS.map(currentColumn), ...EDITABLE_FIELDS.map(draftColumn)];
const supportedColumns = new Set(TRANSFER_COLUMNS);

export interface ImportAcceptedRow {
  row: number;
  productName: string;
  changes: DraftChanges;
  draft: MerchantDraft | null;
}
export interface ImportRejectedRow { row: number; productName?: string; errors: string[] }
export interface MerchantImportPreview {
  accepted: ImportAcceptedRow[];
  rejected: ImportRejectedRow[];
  unchanged: number;
  total: number;
}
export type ImportPreview = MerchantImportPreview;
export interface MerchantImportFile { name: string; data: string | ArrayBuffer | Uint8Array }
type Drafts = Record<string, MerchantDraft>;
type Matrix = { rows: string[][]; errors: Map<number, string[]> };

function accountId(product: MerchantProductSnapshot): string {
  const match = /^accounts\/(\d+)\/products\/.+$/.exec(product.name);
  if (!match) throw new Error("A selected product has an invalid Merchant identity. Reload the snapshot.");
  return match[1];
}

function referenceValues(product: MerchantProductSnapshot): Record<string, string> {
  return {
    merchant_account_id: accountId(product), merchant_product_id: product.name,
    offer_id: product.offerId, content_language: product.contentLanguage, feed_label: product.feedLabel,
    legacy_local: String(product.legacyLocal), internal_product_uuid: product.mapping.internalProductId ?? "",
    design_number: product.mapping.designNumber ?? "", image_url: product.imageLink ?? "", retrieved_at: product.retrievedAt,
  };
}

function exportRows(products: MerchantProductSnapshot[], drafts: Drafts, format: string): string[][] {
  if (!products.length || products.length > MAX_TRANSFER_ROWS) throw new Error("Select between 1 and 10,000 products to export.");
  const seen = new Set<string>();
  return products.map(product => {
    if (seen.has(product.name)) throw new Error("Duplicate Merchant identities cannot be exported. Reload the snapshot.");
    seen.add(product.name);
    const current = getCurrentValues(product);
    const proposed = getProposedValues(product, drafts[product.name]);
    const row: Record<string, string> = { format_version: format, ...referenceValues(product) };
    for (const field of EDITABLE_FIELDS) {
      row[currentColumn(field)] = current[field];
      row[draftColumn(field)] = proposed[field];
    }
    return TRANSFER_COLUMNS.map(column => row[column] ?? "");
  });
}

/** CSV spreadsheet protection is reversible, including legitimate leading apostrophes. */
function protectCsv(value: string): string {
  return /^(?:'|[\s\u0000-\u001f]*[=+@-])/.test(value) ? `'${value}` : value;
}
function restoreCsv(value: string): string {
  return value.startsWith("'") && /^(?:'|[\s\u0000-\u001f]*[=+@-])/.test(value.slice(1)) ? value.slice(1) : value;
}
function quoteCsv(value: string): string {
  return `"${protectCsv(value).replace(/"/g, '""')}"`;
}

/** Exported current_* columns are reference values; edit draft_* columns only. */
export function exportMerchantCsv(products: MerchantProductSnapshot[], drafts: Drafts = {}): string {
  const csv = "\uFEFF" + [TRANSFER_COLUMNS, ...exportRows(products, drafts, CSV_FORMAT)].map(row => row.map(quoteCsv).join(",")).join("\r\n") + "\r\n";
  if (new TextEncoder().encode(csv).byteLength > MAX_TRANSFER_BYTES) throw new Error("The export exceeds 10 MB. Select fewer products.");
  return csv;
}

/** ExcelJS is loaded only for an explicit workbook action, not the dashboard bundle. */
export async function exportMerchantExcel(products: MerchantProductSnapshot[], drafts: Drafts = {}): Promise<Uint8Array> {
  const rows = exportRows(products, drafts, EXCEL_FORMAT);
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Beyond Invitation";
  const sheet = workbook.addWorksheet("Merchant products", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });
  sheet.addRow(TRANSFER_COLUMNS);
  sheet.addRows(rows);
  sheet.columns.forEach((column, index) => { column.width = /description/.test(TRANSFER_COLUMNS[index]) ? 60 : /title|product_id|url/.test(TRANSFER_COLUMNS[index]) ? 42 : 24; column.numFmt = "@"; });
  sheet.getRow(1).eachCell((cell, index) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TRANSFER_COLUMNS[index - 1].startsWith("draft_") ? "FF7B1C2E" : "FF6F5847" } };
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: TRANSFER_COLUMNS.length } };
  const output = new Uint8Array(await workbook.xlsx.writeBuffer());
  if (output.byteLength > MAX_TRANSFER_BYTES) throw new Error("The workbook exceeds 10 MB. Select fewer products.");
  return output;
}

/** Check ZIP metadata before ExcelJS inflates workbook entries. No links are followed. */
function inspectWorkbookArchive(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let offset = bytes.byteLength - 22; offset >= Math.max(0, bytes.byteLength - 65557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error("Choose a valid, unencrypted XLSX workbook.");
  const entries = view.getUint16(end + 10, true);
  const size = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true);
  if (entries > 10000 || entries === 65535 || size === 0xffffffff || offset === 0xffffffff || offset + size > end) throw new Error("The workbook archive exceeds supported limits.");
  let expanded = 0;
  const decoder = new TextDecoder();
  for (let index = 0; index < entries; index++) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) throw new Error("The workbook archive is invalid.");
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    if (next > bytes.byteLength || (view.getUint16(offset + 8, true) & 1)) throw new Error("Encrypted or malformed workbooks are not supported.");
    expanded += view.getUint32(offset + 24, true);
    if (expanded > MAX_EXPANDED_BYTES) throw new Error("The workbook is too large when expanded. Export a smaller selection.");
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (/externalLinks\/|vbaProject/i.test(name)) throw new Error("Workbooks with external links or macros are not supported. Paste values into the exported template.");
    offset = next;
  }
}

async function parseWorkbook(bytes: Uint8Array): Promise<Matrix> {
  inspectWorkbookArchive(bytes);
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  try { await workbook.xlsx.load(bytes as unknown as import("exceljs").Buffer); }
  catch { throw new Error("The XLSX file could not be read. Use an unencrypted exported template."); }
  const sheet = workbook.getWorksheet("Merchant products") ?? workbook.worksheets.find(value => value.state === "visible");
  if (!sheet) throw new Error("The workbook needs a visible product worksheet.");
  if (sheet.rowCount > MAX_TRANSFER_ROWS + 1 || sheet.columnCount > 100) throw new Error("Use at most 10,000 rows and 100 columns per import.");
  const rows: string[][] = [];
  const errors = new Map<number, string[]>();
  const header = sheet.getRow(1);
  sheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const values: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      const value = cell.value;
      let message = "";
      if (cell.type === ExcelJS.ValueType.Formula || cell.type === ExcelJS.ValueType.Error || cell.type === ExcelJS.ValueType.Hyperlink) message = `Cell ${cell.address}: replace formulas, errors and hyperlinks with plain values.`;
      else if (value instanceof Date || typeof value === "boolean") message = `Cell ${cell.address}: use plain text instead of dates or booleans.`;
      else if (typeof value === "number" && (IDENTITIES.includes(header.getCell(column).text as typeof IDENTITIES[number]) || /(?:^|_)gtin$/.test(header.getCell(column).text))) message = `Cell ${cell.address}: identity and GTIN values must be text so leading zeros are preserved.`;
      const text = value === null || value === undefined ? "" : cell.text;
      if (text.length > MAX_CELL_LENGTH) message = `Cell ${cell.address}: the value exceeds the supported length.`;
      if (message) errors.set(rowNumber, [...(errors.get(rowNumber) ?? []), message]);
      values[column - 1] = text;
    });
    rows[rowNumber - 1] = values;
  });
  if (errors.has(1)) throw new Error("Column headers must be plain text.");
  return { rows, errors };
}

async function parseFile(file: MerchantImportFile): Promise<Matrix & { csv: boolean }> {
  const bytes = typeof file.data === "string" ? new TextEncoder().encode(file.data) : file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
  if (!bytes.byteLength || bytes.byteLength > MAX_TRANSFER_BYTES) throw new Error("Choose a nonempty CSV or XLSX file up to 10 MB.");
  if (/\.xlsx$/i.test(file.name)) return { ...await parseWorkbook(bytes), csv: false };
  if (!/\.csv$/i.test(file.name)) throw new Error("Choose a CSV or XLSX file exported from the Merchant Product Manager.");
  let source: string;
  try { source = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw new Error("Save the CSV as UTF-8 and try again."); }
  const { parse } = await import("csv-parse/browser/esm/sync");
  let rows: string[][];
  try { rows = parse(source, { bom: true, skip_empty_lines: true, relax_column_count: true, max_record_size: 200000 }) as string[][]; }
  catch { throw new Error("The CSV is malformed. Preserve template headers and quote multiline fields."); }
  return { rows, errors: new Map(), csv: true };
}

function sameValues(a: DraftValues, b: DraftValues): boolean {
  return EDITABLE_FIELDS.every(field => a[field] === b[field]);
}

/** Pure preview: never saves, publishes or creates products. Caller explicitly applies accepted drafts. */
export async function previewMerchantImport(file: MerchantImportFile, products: MerchantProductSnapshot[], drafts: Drafts = {}): Promise<MerchantImportPreview> {
  const { rows, errors: cellErrors, csv } = await parseFile(file);
  if (rows.length < 2 || rows.length > MAX_TRANSFER_ROWS + 1) throw new Error("Import between 1 and 10,000 product rows.");
  const headers = (rows[0] ?? []).map(value => (value ?? "").trim());
  if (headers.length > 100 || new Set(headers.filter(Boolean)).size !== headers.filter(Boolean).length) throw new Error("Use distinct template column headers, with at most 100 columns.");
  if (headers.some((header, index) => !header && rows.slice(1).some(row => row[index]?.trim()))) throw new Error("A column without a header contains data. Use the exported template headers.");
  for (const column of ["format_version", ...IDENTITIES]) if (!headers.includes(column)) throw new Error(`Required identity column missing: ${column}. Export a fresh template.`);
  if (!EDITABLE_FIELDS.some(field => headers.includes(draftColumn(field)))) throw new Error("Include at least one editable draft_* column.");
  const productIndex = new Map<string, MerchantProductSnapshot>();
  for (const product of products) {
    if (productIndex.has(product.name)) throw new Error("The current snapshot contains duplicate identities. Reload it before importing.");
    productIndex.set(product.name, product);
  }
  const entries = rows.slice(1).map((cells, index) => {
    const values: Record<string, string> = Object.create(null);
    for (let column = 0; column < headers.length; column++) values[headers[column]] = cells[column] ?? "";
    return { row: index + 2, cells, values };
  }).filter(entry => entry.cells.some(value => value?.trim()));
  const duplicateCounts = new Map<string, number>();
  for (const entry of entries) {
    const identity = csv ? restoreCsv(entry.values.merchant_product_id) : entry.values.merchant_product_id;
    duplicateCounts.set(identity, (duplicateCounts.get(identity) ?? 0) + 1);
  }
  const result: MerchantImportPreview = { accepted: [], rejected: [], unchanged: 0, total: entries.length };
  for (const entry of entries) {
    const errors = [...(cellErrors.get(entry.row) ?? [])];
    const format = csv ? CSV_FORMAT : EXCEL_FORMAT;
    if (entry.values.format_version !== format) errors.push("Unrecognized template version. Export a fresh file for this format.");
    const values = Object.fromEntries(Object.entries(entry.values).map(([key, value]) => [key, csv && entry.values.format_version === CSV_FORMAT ? restoreCsv(value) : value]));
    const productName = values.merchant_product_id;
    if ((duplicateCounts.get(productName) ?? 0) > 1) errors.push("Duplicate Merchant identity in this import. Every duplicate row is rejected.");
    if (entry.cells.length > headers.length && entry.cells.slice(headers.length).some(value => value?.trim())) errors.push("The row has data beyond the template headers.");
    for (const [key, value] of Object.entries(values)) {
      if (!supportedColumns.has(key) && value) errors.push(`Unsupported column: ${key || "unnamed"}.`);
      if (value.length > MAX_CELL_LENGTH) errors.push(`Column ${key} exceeds the supported length.`);
    }
    const product = productIndex.get(productName);
    if (!product) errors.push("This Merchant product is absent from the current snapshot. No new products are created.");
    if (product) {
      if (getDraftStatus(product, drafts[product.name]) === "stale") errors.push("This product has a draft based on older Google values. Review it in the individual editor before importing.");
      const references = referenceValues(product);
      for (const column of IDENTITIES) if (values[column] !== references[column]) errors.push(`Identity mismatch in ${column}. Export a fresh template.`);
      const current = getCurrentValues(product);
      for (const field of EDITABLE_FIELDS) if (headers.includes(currentColumn(field)) && values[currentColumn(field)] !== current[field]) errors.push(`Current ${fieldName(field)} differs from this snapshot. Re-export before importing changes.`);
    }
    if (errors.length || !product) { result.rejected.push({ row: entry.row, productName, errors }); continue; }
    const existing = getProposedValues(product, drafts[product.name]);
    const proposed = { ...existing };
    for (const field of EDITABLE_FIELDS) if (headers.includes(draftColumn(field))) proposed[field] = values[draftColumn(field)];
    const draft = createDraft(product, proposed);
    if (draft?.validation.length) {
      result.rejected.push({ row: entry.row, productName, errors: draft.validation.map(issue => `${issue.field}: ${issue.message}`) });
      continue;
    }
    if (sameValues(existing, getProposedValues(product, draft ?? undefined))) { result.unchanged++; continue; }
    result.accepted.push({ row: entry.row, productName, changes: draft?.changes ?? {}, draft });
  }
  return result;
}
