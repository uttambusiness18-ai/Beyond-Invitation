"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { MerchantProductSnapshot } from "@/lib/channels/core/types";
import { EDITABLE_FIELDS, FIELD_LABELS, createDraft, getCurrentValues, getDraftStatus, getProposedValues, previewBulkChanges, type BulkOperation, type BulkPreview, type DraftValues, type EditableField, type MerchantDraft } from "@/lib/channels/google-merchant/drafts";
import styles from "./GoogleMerchantDashboard.module.css";

const optionalFields = EDITABLE_FIELDS.filter(field => field !== "title" && field !== "description");
const date = (value: string) => new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export function ProductEditor({ product, draft, saving, onSave, onClose, onDirtyChange, children }: {
  product: MerchantProductSnapshot; draft?: MerchantDraft; saving: boolean; children: ReactNode;
  onSave: (productName: string, draft: MerchantDraft | null) => Promise<void>; onClose: () => void; onDirtyChange: (dirty: boolean) => void;
}) {
  const current = useMemo(() => getCurrentValues(product), [product]);
  const [values, setValues] = useState<DraftValues>(() => getProposedValues(product, draft));
  const [validation, setValidation] = useState<MerchantDraft["validation"]>([]);
  const draftStatus = getDraftStatus(product, draft);
  const changed = EDITABLE_FIELDS.filter(field => values[field] !== current[field]);
  useEffect(() => {
    const saved = getProposedValues(product, draft);
    onDirtyChange(EDITABLE_FIELDS.some(field => values[field] !== saved[field]));
    return () => onDirtyChange(false);
  }, [values, product, draft, onDirtyChange]);
  async function save() {
    const next = createDraft(product, values);
    setValidation(next?.validation ?? []);
    if (next?.validation.length) return;
    await onSave(product.name, next);
  }
  return <section id="merchant-editor" className={styles.editor} aria-label={`Edit ${product.offerId}`}>
    <header className={styles.editorHeading}><div><span className={styles.eyebrow}>MERCHANT DRAFT</span><h2>{product.mapping.designNumber || product.offerId}</h2><p>{product.name}</p></div><button aria-label="Close editor" onClick={onClose}><X size={18} /></button></header>
    <p className={styles.help}>Compare the retrieved Google values with your proposed edits. Only the draft in this browser is saved. Leave unknown identifiers and specifications blank.</p>
    {draftStatus === "stale" && <p className={styles.notice}>Google data has changed since this draft was created. Review every changed field before saving again.</p>}
    {draft && <p className={styles.help}>Last edited: {date(draft.updatedAt)} · {Object.keys(draft.changes).length} saved changed field(s) · {draftStatus}</p>}
    <div className={styles.comparisonHeading}><span>Attribute</span><span>Current Google Merchant value</span><span>Proposed draft value</span></div>
    <div className={styles.editorFields}>{EDITABLE_FIELDS.map(field => {
      const isLong = ["description", "productType", "gtin"].includes(field);
      const issues = validation.filter(issue => issue.field === field);
      return <div className={`${styles.editRow} ${values[field] !== current[field] ? styles.editRowChanged : ""}`} key={field}>
        <label htmlFor={`merchant-edit-${field}`}>{FIELD_LABELS[field]}{["productType", "gtin"].includes(field) && <small>One value per line</small>}</label>
        <div className={styles.oldValue}>{current[field] || <span className={styles.emptyValue}>Not provided</span>}</div>
        <div>{isLong ? <textarea id={`merchant-edit-${field}`} rows={field === "description" ? 4 : 2} disabled={saving} value={values[field]} onChange={event => setValues(previous => ({ ...previous, [field]: event.target.value }))} aria-invalid={issues.length > 0} /> : <input id={`merchant-edit-${field}`} disabled={saving} value={values[field]} onChange={event => setValues(previous => ({ ...previous, [field]: event.target.value }))} aria-invalid={issues.length > 0} />}{issues.map(issue => <p className={styles.fieldError} role="alert" key={issue.message}>{issue.message}</p>)}</div>
      </div>;
    })}</div>
    <footer className={styles.editorFooter}><span>{changed.length} changed field(s)</span><div className={styles.actions}><button disabled={saving} onClick={() => { setValues(getProposedValues(product, draft)); setValidation([]); }}>Discard unsaved edits</button><button disabled={saving || !draft} onClick={() => { if (window.confirm("Remove this saved draft and return to the retrieved Google values?")) void onSave(product.name, null); }}>Reset saved draft</button><button className={styles.primary} disabled={saving} onClick={() => void save()}>Save draft</button></div></footer>
    <details className={styles.diagnostics}><summary>Retrieved product details, eligibility and issues</summary>{children}</details>
  </section>;
}

export function ChangePreview({ title, changes, rejected, unchanged, saving, onApply, onCancel }: {
  title: string; changes: BulkPreview["changes"]; rejected: { productName?: string; reason: string }[];
  unchanged: number; saving: boolean; onApply: () => void; onCancel: () => void;
}) {
  return <section className={styles.previewPanel} aria-label={title}>
    <header className={styles.sectionHeading}><div><span className={styles.eyebrow}>REVIEW BEFORE APPLYING</span><h2>{title}</h2></div><button onClick={onCancel} disabled={saving}>Cancel preview</button></header>
    <p><strong>{changes.length} product(s) affected</strong> · {rejected.length} rejected · {unchanged} unchanged</p>
    <div className={styles.tableScroll}><table><thead><tr><th>Merchant product</th><th>Changed field</th><th>Before</th><th>After</th></tr></thead><tbody>{changes.slice(0, 100).flatMap(change => EDITABLE_FIELDS.filter(field => change.before[field] !== change.after[field]).map(field => <tr key={`${change.productName}:${field}`}><td>{change.productName}</td><td>{FIELD_LABELS[field]}</td><td>{change.before[field] || "(empty)"}</td><td>{change.after[field] || "(empty)"}</td></tr>))}</tbody></table></div>
    {changes.length > 100 && <p className={styles.help}>Showing the first 100 affected products. The full affected count above will be applied.</p>}
    {rejected.length > 0 && <details open className={styles.rejections}><summary>Rejected changes ({rejected.length})</summary><ul>{rejected.slice(0, 100).map((row, index) => <li key={index}><strong>{row.productName || `Row ${index + 1}`}</strong>: {row.reason}</li>)}</ul>{rejected.length > 100 && <p>Showing the first 100 rejections.</p>}</details>}
    <button className={styles.primary} disabled={saving || changes.length === 0} onClick={onApply}>Apply {changes.length} accepted draft change(s)</button>
  </section>;
}

export function BulkEditor({ products, drafts, saving, onApply, onClose }: {
  products: MerchantProductSnapshot[]; drafts: Record<string, MerchantDraft>; saving: boolean;
  onApply: (changes: BulkPreview["changes"]) => Promise<void>; onClose: () => void;
}) {
  const [kind, setKind] = useState("prefix");
  const [field, setField] = useState<EditableField>("title");
  const [value, setValue] = useState("");
  const [find, setFind] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [clearFields, setClearFields] = useState<EditableField[]>([]);
  const [preview, setPreview] = useState<BulkPreview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { setPreview(null); }, [drafts]);
  function inspect() {
    setError("");
    let operation: BulkOperation;
    if (kind === "findReplace") operation = { kind, field: field === "description" ? "description" : "title", find, replace: value, caseSensitive };
    else if (kind === "prefix" || kind === "suffix") operation = { kind, value };
    else if (kind === "clear") operation = { kind, fields: clearFields };
    else if (kind === "reset") operation = { kind };
    else operation = { kind: "set", field, value };
    try { setPreview(previewBulkChanges(products, drafts, operation)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The bulk change could not be previewed."); }
  }
  return <section id="merchant-bulk-editor" className={styles.bulkPanel} aria-label="Bulk editor">
    <header className={styles.sectionHeading}><div><span className={styles.eyebrow}>BULK DRAFT EDITOR</span><h2>{products.length} selected product(s)</h2></div><button onClick={onClose} disabled={saving}>Close bulk editor</button></header>
    <div className={styles.bulkControls}>
      <label>Operation<select value={kind} onChange={event => { setKind(event.target.value); setPreview(null); setField(event.target.value === "set" ? "description" : "title"); }}><option value="prefix">Add title prefix</option><option value="suffix">Add title suffix</option><option value="findReplace">Find and replace</option><option value="set">Assign / replace attribute</option><option value="clear">Clear optional attributes</option><option value="reset">Reset draft changes</option></select></label>
      {(kind === "set" || kind === "findReplace") && <label>Attribute<select value={field} onChange={event => { setField(event.target.value as EditableField); setPreview(null); }}>{(kind === "findReplace" ? ["title", "description"] as EditableField[] : EDITABLE_FIELDS).map(value => <option key={value} value={value}>{FIELD_LABELS[value]}</option>)}</select></label>}
      {kind === "findReplace" && <label>Find text<input value={find} onChange={event => { setFind(event.target.value); setPreview(null); }} /></label>}
      {!["clear", "reset"].includes(kind) && <label>{kind === "findReplace" ? "Replace with" : kind === "prefix" ? "Title prefix" : kind === "suffix" ? "Title suffix" : "New value"}<textarea rows={2} value={value} onChange={event => { setValue(event.target.value); setPreview(null); }} /></label>}
    </div>
    {kind === "findReplace" && <label className={styles.checkboxLabel}><input type="checkbox" checked={caseSensitive} onChange={event => { setCaseSensitive(event.target.checked); setPreview(null); }} />Match case</label>}
    {kind === "clear" && <fieldset className={styles.clearFields}><legend>Optional attributes to clear</legend>{optionalFields.map(value => <label key={value}><input type="checkbox" checked={clearFields.includes(value)} onChange={event => { setClearFields(previous => event.target.checked ? [...previous, value] : previous.filter(field => field !== value)); setPreview(null); }} />{FIELD_LABELS[value]}</label>)}</fieldset>}
    {kind === "reset" && <p className={styles.notice}>The preview will show saved draft values returning to the retrieved Google values.</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <button onClick={inspect} disabled={saving || products.length === 0}>Preview bulk changes</button>
    {preview && <ChangePreview title="Bulk change preview" changes={preview.changes} rejected={preview.rejected.map(row => ({ productName: row.productName, reason: row.issues.map(issue => `${FIELD_LABELS[issue.field]}: ${issue.message}`).join("; ") }))} unchanged={preview.unchanged} saving={saving} onCancel={() => setPreview(null)} onApply={() => void onApply(preview.changes).then(() => setPreview(null)).catch(() => {})} />}
  </section>;
}
