"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BUSINESS_NAME, CONTACT } from "@/lib/site-config";
import { isValidIndianMobile, normaliseMobile } from "@/lib/contact";
import { notifyShoppingContactSaved } from "@/lib/shopping-activity-events";
import {
  DESIGN_CONSULTATION_REQUIREMENT,
  validateConsultationDetails,
  type ConsultationProduct,
} from "@/lib/design-consultation";
import styles from "./ProductConsultation.module.css";

export default function ProductConsultation({
  product,
}: {
  product: ConsultationProduct;
}) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const mobileRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);
  const request = useRef<AbortController | null>(null);
  const submission = useRef<{ payload: string; requestId: string } | null>(
    null,
  );
  const mounted = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    mobile?: string;
  }>({});
  const [success, setSuccess] = useState<{ name: string } | null>(null);
  const [values, setValues] = useState({ name: "", mobile: "", email: "", notes: "", website: "" });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (open && success) successRef.current?.focus({ preventScroll: true });
  }, [open, success]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || success) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const read = (field: string) => String(data.get(field) || "").trim();
    const name = read("name");
    const mobile = normaliseMobile(read("mobile"));
    const invalid: typeof fieldErrors = {};
    if (!name) invalid.name = "Please enter your name.";
    if (!isValidIndianMobile(mobile))
      invalid.mobile = "Please enter a valid 10-digit Indian mobile number.";
    setError("");
    setFieldErrors(invalid);
    if (invalid.name || invalid.mobile) {
      (invalid.name ? nameRef : mobileRef).current?.focus();
      return;
    }

    let consultation;
    try {
      consultation = validateConsultationDetails({
        product,
        notes: read("notes"),
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Please check your details and try again.",
      );
      return;
    }
    const payload = {
      name,
      mobile,
      email: read("email"),
      requirement: DESIGN_CONSULTATION_REQUIREMENT,
      consultation,
      website: read("website"),
    };
    const serialized = JSON.stringify(payload);
    if (submission.current?.payload !== serialized) {
      submission.current = {
        payload: serialized,
        requestId: crypto.randomUUID(),
      };
    }
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 25_000);
    submitting.current = true;
    setBusy(true);
    try {
      const response = await fetch("/api/contact-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          ...payload,
          requestId: submission.current.requestId,
        }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (
        !response.ok ||
        result?.success !== true ||
        typeof result?.id !== "string" || !result.id
      ) {
        throw new Error(
          typeof result?.message === "string" && result.message.trim()
            ? result.message
            : "We couldn't save your request. Please try again or call us.",
        );
      }
      notifyShoppingContactSaved();
      if (mounted.current) setSuccess({ name });
    } catch (caught) {
      if (mounted.current) {
        setError(
          controller.signal.aborted
            ? "We couldn't confirm your request in time. Please retry; your request won't be duplicated."
            : caught instanceof Error
              ? caught.message
              : "We couldn't save your request. Please try again or call us.",
        );
      }
    } finally {
      clearTimeout(timeout);
      submitting.current = false;
      request.current = null;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <section className={styles.section} aria-labelledby={`${id}-section-title`}>
      <p className={styles.eyebrow}>Design Consultation</p>
      <div className={styles.content}>
        <h2 id={`${id}-section-title`} className={styles.heading}>Talk to our design team</h2>
        <p className={styles.intro}>
          Need help choosing your invitations? Share a few details and we&apos;ll contact you within 24 hours.
        </p>
        <dl className={styles.details}>
          <div><dt>Hosted by:</dt><dd>{BUSINESS_NAME}</dd></div>
          <div><dt>Call us:</dt><dd><a href={`tel:+${CONTACT.whatsappNumber}`}>{CONTACT.displayPhone}</a></dd></div>
          <div><dt>Response time:</dt><dd>Within 24 hours</dd></div>
        </dl>
        <DialogTrigger isOpen={open} onOpenChange={setOpen}>
          <Button type="button" className={styles.button}>
            {success ? "View request confirmation" : "Request a consultation"}
          </Button>
          <Dialog className={styles.dialog} overlayClassName={styles.overlay} showCloseButton={false}
            dialogProps={{ "aria-describedby": `${id}-dialog-description` }}>
            <div className={styles.dialogContent} data-no-text-motion>
              <DialogClose type="button" variant="ghost" size="icon" className={styles.close} aria-label="Close consultation form">
                <X size={22} aria-hidden="true" />
              </DialogClose>
              {success ? (
                <div className={styles.success}>
                  <span className={styles.successIcon}><Check size={28} aria-hidden="true" /></span>
                  <DialogTitle ref={successRef} tabIndex={-1}>Request received</DialogTitle>
                  <DialogDescription id={`${id}-dialog-description`}>
                    Thank you, {success.name}. Our team will contact you <strong>within 24 hours</strong> to discuss your requirements.
                  </DialogDescription>
                  <DialogClose type="button" className={styles.button}>Done</DialogClose>
                </div>
              ) : (
                <>
                  <DialogHeader>
                    <p className={styles.modalEyebrow}>Beyond Invitation</p>
                    <DialogTitle className={styles.modalTitle}>Request a design consultation</DialogTitle>
                    <DialogDescription id={`${id}-dialog-description`} className={styles.modalDescription}>
                      Leave your details and our team will contact you within 24 hours.
                    </DialogDescription>
                  </DialogHeader>
                  <p className={styles.product}><span>Selected design</span>{product.name} <small>Code: {product.designNo}</small></p>
                  <form onSubmit={submit} aria-label="Design consultation request" aria-busy={busy}>
                    <fieldset className={styles.fields} disabled={busy}>
                      <legend className="sr-only">Your contact details</legend>
                      <div className={styles.field}>
                        <Label htmlFor={`${id}-name`}>Full name <span aria-hidden="true">*</span></Label>
                        <Input ref={nameRef} id={`${id}-name`} name="name" autoComplete="name" required maxLength={100} autoFocus
                          value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
                          placeholder="Your name" aria-invalid={Boolean(fieldErrors.name)}
                          aria-describedby={fieldErrors.name ? `${id}-name-error` : undefined} />
                        {fieldErrors.name && <p id={`${id}-name-error`} className={styles.fieldError}>{fieldErrors.name}</p>}
                      </div>
                      <div className={styles.field}>
                        <Label htmlFor={`${id}-mobile`}>Mobile number <span aria-hidden="true">*</span></Label>
                        <Input ref={mobileRef} id={`${id}-mobile`} name="mobile" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30}
                          value={values.mobile} onChange={(event) => setValues((current) => ({ ...current, mobile: event.target.value }))}
                          placeholder="10-digit Indian mobile number" aria-invalid={Boolean(fieldErrors.mobile)}
                          aria-describedby={fieldErrors.mobile ? `${id}-mobile-error` : undefined} />
                        {fieldErrors.mobile && <p id={`${id}-mobile-error`} className={styles.fieldError}>{fieldErrors.mobile}</p>}
                      </div>
                      <div className={styles.field}>
                        <Label htmlFor={`${id}-email`}>Email <span className={styles.optional}>(optional)</span></Label>
                        <Input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com"
                          value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} />
                      </div>
                      <div className={styles.field}>
                        <Label htmlFor={`${id}-notes`}>How can we help? <span className={styles.optional}>(optional)</span></Label>
                        <Textarea id={`${id}-notes`} name="notes" rows={3} maxLength={1000}
                          value={values.notes} onChange={(event) => setValues((current) => ({ ...current, notes: event.target.value }))}
                          placeholder="Tell us about your design, quantity or customisation needs." />
                      </div>
                      <div className={styles.honeypot} aria-hidden="true" inert>
                        <Label htmlFor={`${id}-website`}>Website</Label>
                        <Input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off"
                          value={values.website} onChange={(event) => setValues((current) => ({ ...current, website: event.target.value }))} />
                      </div>
                      {error && <p className={styles.error} role="alert">{error} You can also call <a href={`tel:+${CONTACT.whatsappNumber}`}>{CONTACT.displayPhone}</a>.</p>}
                      <Button type="submit" className={`${styles.button} ${styles.submit}`} isDisabled={busy}>
                        {busy && <LoaderCircle size={18} className={styles.spinner} aria-hidden="true" />}
                        {busy ? "Sending your request..." : "Request a callback"}
                      </Button>
                      <p className={styles.formNote}>We&apos;ll use your number to follow up on your consultation and selected designs.</p>
                    </fieldset>
                  </form>
                </>
              )}
            </div>
          </Dialog>
        </DialogTrigger>
      </div>
    </section>
  );
}
