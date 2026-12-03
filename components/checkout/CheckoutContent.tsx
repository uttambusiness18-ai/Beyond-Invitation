"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { useAuth } from "@/components/AuthProvider";
import ProductPrice from "@/components/ProductPrice";
import { useCurrency } from "@/components/CurrencyProvider";
import { useRazorpayCheckout } from "@/components/useRazorpayCheckout";
import { useShippingQuote } from "@/components/useShippingQuote";
import { formatProductName } from "@/lib/product-name";
import { formatDeliveryEstimate, isValidIndianPincode } from "@/lib/shipping";
import { clearCheckoutDraft, paymentResultUrl, readCheckoutDraft, saveCheckoutDraft, savePaymentAttempt, type CheckoutDraft } from "@/lib/payment-attempt";
import { ORDER_NOTE_MAX_LENGTH } from "@/lib/cart-note";
import styles from "./CheckoutContent.module.css";

export type CheckoutContentProps = {
  onBackToCart: () => void;
  onBusyChange?: (busy: boolean) => void;
  onGatewayOpen?: () => void;
  onGatewayClose?: () => void;
  onComplete?: () => void;
};

const initialForm: CheckoutDraft = {
  name: "", email: "", contact: "", addressLine1: "", addressLine2: "",
  city: "", state: "", pincode: "", country: "India", notes: "",
};

const chargedMoney = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(amount);

export default function CheckoutContent({ onBackToCart, onBusyChange, onGatewayOpen, onGatewayClose, onComplete }: CheckoutContentProps) {
  const { formatPrice: money, currency } = useCurrency();
  const { items, ready, orderNote, setOrderNote, totalItems, totalPrice, clearCart, deliveryPincode, setDeliveryPincode } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const { startCheckout, loading } = useRazorpayCheckout();
  const [form, setForm] = useState<CheckoutDraft>(() => ({ ...initialForm, pincode: deliveryPincode }));
  const formRef = useRef(form);
  const formElement = useRef<HTMLFormElement>(null);
  const pincodeEdited = useRef(false);
  const draftRestored = useRef(false);
  const paymentCompleted = useRef(false);
  const [draftReady, setDraftReady] = useState(false);
  const shipping = useShippingQuote(items, form.pincode);
  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [statesAttempt, setStatesAttempt] = useState(0);
  const [statesError, setStatesError] = useState("");
  const [citiesError, setCitiesError] = useState("");
  const [manualCityMode, setManualCityMode] = useState(false);
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState<keyof CheckoutDraft | null>(null);

  useEffect(() => { onBusyChange?.(loading); }, [loading, onBusyChange]);

  useEffect(() => {
    if (!ready || draftRestored.current) return;
    draftRestored.current = true;
    const draft = readCheckoutDraft();
    const restored = {
      ...(draft ?? formRef.current),
      pincode: deliveryPincode || draft?.pincode || formRef.current.pincode,
      notes: orderNote,
    };
    if (restored.pincode) {
      pincodeEdited.current = true;
      if (!deliveryPincode) setDeliveryPincode(restored.pincode);
    }
    formRef.current = restored;
    setForm(restored);
    setDraftReady(true);
  }, [ready, orderNote, deliveryPincode, setDeliveryPincode]);

  useEffect(() => {
    if (pincodeEdited.current || !deliveryPincode || formRef.current.pincode) return;
    const updated = { ...formRef.current, pincode: deliveryPincode };
    formRef.current = updated;
    setForm(updated);
  }, [deliveryPincode]);

  useEffect(() => {
    if (!user || !draftReady) return;
    const name = user.user_metadata.full_name || user.user_metadata.name;
    const current = formRef.current;
    const updated = {
      ...current,
      name: current.name || (typeof name === "string" ? name : ""),
      email: current.email || user.email || "",
      contact: current.contact || (user.phone ? `+${user.phone.replace(/^\+/, "")}` : ""),
    };
    formRef.current = updated;
    setForm(updated);
  }, [user, draftReady]);

  useEffect(() => {
    // Only save settled, hydrated values. A successful payment must stay cleared.
    if (draftReady && !paymentCompleted.current) saveCheckoutDraft({ ...form, notes: orderNote });
  }, [form, orderNote, draftReady]);

  useEffect(() => {
    const controller = new AbortController();
    setStatesLoading(true);
    setStatesError("");
    void (async () => {
      try {
        const response = await fetch("/api/locations/states", { signal: controller.signal });
        const result = await response.json() as { states?: string[]; error?: string };
        if (!response.ok || result.error || !Array.isArray(result.states)) throw new Error("States unavailable");
        if (!controller.signal.aborted) setStates(result.states);
      } catch {
        if (!controller.signal.aborted) {
          setStates([]);
          setStatesError("The state list could not be loaded. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setStatesLoading(false);
      }
    })();
    return () => controller.abort();
  }, [statesAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    setCities([]);
    setCitiesError("");
    if (!form.state) {
      setCitiesLoading(false);
      return () => controller.abort();
    }
    setCitiesLoading(true);
    void (async () => {
      try {
        const response = await fetch(`/api/locations/cities?state=${encodeURIComponent(form.state)}`, { signal: controller.signal });
        const result = await response.json() as { cities?: string[]; error?: string };
        if (!response.ok || result.error || !Array.isArray(result.cities)) throw new Error("Cities unavailable");
        if (controller.signal.aborted) return;
        setCities(result.cities);
        if (!result.cities.length) {
          setManualCityMode(true);
          setCitiesError("City list is unavailable for this state. Please enter your city.");
        } else if (formRef.current.city && !result.cities.includes(formRef.current.city)) {
          setManualCityMode(true);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCities([]);
          setManualCityMode(true);
          setCitiesError("The city list could not be loaded. Please enter your city.");
        }
      } finally {
        if (!controller.signal.aborted) setCitiesLoading(false);
      }
    })();
    return () => controller.abort();
  }, [form.state]);

  function commitForm(next: CheckoutDraft, note = orderNote) {
    formRef.current = next;
    setForm(next);
    // Save each edit immediately so closing the popup cannot lose the last input.
    if (draftRestored.current && !paymentCompleted.current) saveCheckoutDraft({ ...next, notes: note });
  }

  function updateField(key: keyof CheckoutDraft, value: string) {
    if (loading) return;
    if (invalidField === key) setInvalidField(null);
    if (key === "notes") setOrderNote(value);
    if (key === "pincode") {
      value = value.replace(/\D/g, "").slice(0, 6);
      pincodeEdited.current = true;
      setDeliveryPincode(value);
    }
    commitForm({ ...formRef.current, [key]: value }, key === "notes" ? value : orderNote);
  }

  function handleStateChange(state: string) {
    if (loading || form.state === state) return;
    commitForm({ ...formRef.current, state, city: "" });
    setInvalidField(null);
    setCities([]);
    setManualCityMode(false);
    setCitiesError("");
  }

  function validateForm(): { field: keyof CheckoutDraft; message: string } | null {
    if (!form.name.trim()) return { field: "name", message: "Please enter your full name." };
    if (!form.contact.trim()) return { field: "contact", message: "Please enter your mobile number." };
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return { field: "email", message: "Please enter a valid email address." };
    if (!form.addressLine1.trim()) return { field: "addressLine1", message: "Please enter your delivery address." };
    if (!form.state.trim()) return { field: "state", message: "Please select your state." };
    if (!form.city.trim()) return { field: "city", message: "Please enter or select your city." };
    if (!isValidIndianPincode(form.pincode)) return { field: "pincode", message: "Please enter a valid six-digit Indian PIN code." };
    if (form.country !== "India") return { field: "country", message: "Online delivery is currently available within India." };
    return null;
  }

  function handlePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setInvalidField(null);
    const validation = validateForm();
    if (validation) {
      setError(validation.message);
      setInvalidField(validation.field);
      (formElement.current?.elements.namedItem(validation.field) as HTMLElement | null)?.focus();
      return;
    }
    if (!shipping.quote || shipping.quote.expiresAt <= Date.now()) {
      setError("Please wait for a current shipping estimate before paying.");
      shipping.refresh();
      return;
    }
    saveCheckoutDraft({ ...form, notes: orderNote });
    onBusyChange?.(true);
    void startCheckout({
      expectedAmountPaise: shipping.quote.totalPaise,
      expectedShippingAmountPaise: shipping.quote.amountPaise,
      service: "standard",
      items: items.map(({ itemCode, slug, quantity }) => ({ itemCode, slug, quantity })),
      customer: {
        name: form.name.trim(), email: form.email.trim(), contact: form.contact.trim(),
        addressLine1: form.addressLine1.trim(), addressLine2: form.addressLine2.trim(),
        city: form.city.trim(), state: form.state.trim(), pincode: form.pincode.trim(),
        country: form.country.trim(), notes: orderNote.trim(),
      },
      onGatewayOpen,
      onDismiss: () => { onGatewayClose?.(); onBusyChange?.(false); },
      onSuccess: ({ paymentId, websiteOrderId, paymentPending, trackingToken, receiptToken }) => {
        paymentCompleted.current = true;
        clearCheckoutDraft();
        clearCart();
        onComplete?.();
        router.push(paymentResultUrl({ paymentId, websiteOrderId, trackingToken, receiptToken, status: paymentPending ? "pending" : "success" }));
      },
      onFailure: (attempt) => {
        savePaymentAttempt(attempt);
        onComplete?.();
        router.push(paymentResultUrl({ ...attempt, status: attempt.reason === "verification" ? "pending" : "failed" }));
      },
      onError: (message) => { onGatewayClose?.(); onBusyChange?.(false); setError(message); },
      onQuoteChanged: shipping.refresh,
    });
  }

  const invalid = (field: keyof CheckoutDraft) => invalidField === field || undefined;

  if (!ready || !draftReady) return <div className={styles.status} aria-busy="true"><p role="status">Loading your checkout…</p></div>;
  if (items.length === 0) return <div className={styles.status}>
    <p>Your cart is empty. Add products before checkout.</p>
    <button type="button" className={styles.secondaryButton} onClick={onBackToCart}>Back to cart</button>
  </div>;

  return (
    <form ref={formElement} onSubmit={handlePayment} noValidate className={styles.layout}>
      <section className={styles.details} aria-labelledby="checkout-contact-title">
        <h2 id="checkout-contact-title" className={styles.sectionTitle}>Contact & delivery</h2>
        <p className={styles.intro}>Where should we send your order?</p>
        <fieldset disabled={loading} aria-busy={loading} className={styles.fields}>
          <legend className={styles.srOnly}>Customer contact and delivery address</legend>
          <label className={styles.field}>Full name <span aria-hidden="true">*</span>
            <input name="name" autoComplete="name" required maxLength={200} value={form.name} aria-invalid={invalid("name")} onChange={(event) => updateField("name", event.target.value)} placeholder="Full name" />
          </label>
          <label className={styles.field}>Mobile number <span aria-hidden="true">*</span>
            <input name="contact" type="tel" autoComplete="tel" required maxLength={40} value={form.contact} aria-invalid={invalid("contact")} onChange={(event) => updateField("contact", event.target.value)} placeholder="Mobile number" />
          </label>
          <label className={`${styles.field} ${styles.fullWidth}`}>Email address <span aria-hidden="true">*</span>
            <input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} aria-invalid={invalid("email")} onChange={(event) => updateField("email", event.target.value)} placeholder="you@example.com" />
          </label>
          <label className={`${styles.field} ${styles.fullWidth}`}>Address <span aria-hidden="true">*</span>
            <input name="addressLine1" autoComplete="address-line1" required maxLength={500} value={form.addressLine1} aria-invalid={invalid("addressLine1")} onChange={(event) => updateField("addressLine1", event.target.value)} placeholder="House, building and street" />
          </label>
          <label className={`${styles.field} ${styles.fullWidth}`}>Apartment, area or landmark <span className={styles.optional}>(optional)</span>
            <input name="addressLine2" autoComplete="address-line2" maxLength={500} value={form.addressLine2} onChange={(event) => updateField("addressLine2", event.target.value)} placeholder="Additional address details" />
          </label>
          <div className={styles.fieldGroup}>
            <label className={styles.field}>State <span aria-hidden="true">*</span>
              <select name="state" autoComplete="address-level1" required value={form.state} aria-invalid={invalid("state")} onChange={(event) => handleStateChange(event.target.value)} disabled={statesLoading}>
                <option value="">{statesLoading ? "Loading states…" : "Select state"}</option>
                {form.state && !states.includes(form.state) && <option value={form.state}>{form.state}</option>}
                {states.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            {statesError && <p className={styles.locationError} role="status">{statesError} <button type="button" className={styles.textButton} onClick={() => setStatesAttempt((value) => value + 1)}>Retry</button></p>}
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.field}>City <span aria-hidden="true">*</span>
              {manualCityMode ? <input name="city" autoComplete="address-level2" required maxLength={500} value={form.city} aria-invalid={invalid("city")} onChange={(event) => updateField("city", event.target.value)} placeholder="Enter city" />
                : <select name="city" autoComplete="address-level2" required value={form.city} aria-invalid={invalid("city")} onChange={(event) => updateField("city", event.target.value)} disabled={!form.state || citiesLoading}>
                  <option value="">{!form.state ? "Select state first" : citiesLoading ? "Loading cities…" : "Select city"}</option>
                  {form.city && !cities.includes(form.city) && <option value={form.city}>{form.city}</option>}
                  {cities.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>}
            </label>
            {form.state && !citiesLoading && (!manualCityMode || cities.length > 0) && <button type="button" className={styles.textButton} onClick={() => setManualCityMode((value) => !value)}>{manualCityMode ? "Choose from list" : "Enter city manually"}</button>}
            {citiesError && <p className={styles.locationError} role="status">{citiesError}</p>}
          </div>
          <label className={styles.field}>PIN code <span aria-hidden="true">*</span>
            <input name="pincode" type="text" inputMode="numeric" autoComplete="postal-code" required maxLength={6} value={form.pincode} aria-invalid={invalid("pincode") || (form.pincode.length === 6 && !shipping.validPincode) || undefined} onChange={(event) => updateField("pincode", event.target.value)} placeholder="6-digit PIN code" />
          </label>
          <label className={styles.field}>Country
            <input name="country" autoComplete="country-name" readOnly value={form.country} aria-invalid={invalid("country")} />
          </label>
          <label className={`${styles.field} ${styles.fullWidth}`}>Order note <span className={styles.optional}>(optional)</span>
            <textarea name="notes" value={orderNote} onChange={(event) => updateField("notes", event.target.value)} rows={3} maxLength={ORDER_NOTE_MAX_LENGTH} placeholder="Personalisation or delivery instructions" />
          </label>
        </fieldset>
      </section>
      <aside className={styles.summary} aria-labelledby="checkout-summary-title">
        <h2 id="checkout-summary-title" className={styles.sectionTitle}>Order summary</h2>
        <ul className={styles.items}>
          {items.map((item) => <li key={item.slug} className={styles.item}>
            <div className={styles.itemDetail}><p className={styles.itemName}>{formatProductName(item.name, item.printName)}</p><p className={styles.itemQuantity}><span>{item.quantity} ×</span> <ProductPrice price={item.price} mrp={item.mrp} /></p></div>
            <span className={styles.itemTotal}>{money(item.price * item.quantity)}</span>
          </li>)}
        </ul>
        <dl className={styles.totals}>
          <div><dt>Subtotal ({totalItems} items)</dt><dd>{money(shipping.quote ? shipping.quote.subtotalPaise / 100 : totalPrice)}</dd></div>
          <div><dt>Shipping</dt><dd>{shipping.quote ? money(shipping.quote.amountPaise / 100) : shipping.loading ? "Checking…" : "—"}</dd></div>
          <div className={styles.total}><dt>Total</dt><dd>{shipping.quote ? money(shipping.quote.totalPaise / 100) : "—"}</dd></div>
        </dl>
        <div className={`${styles.shippingStatus} ${shipping.error ? styles.shippingError : ""}`} role="status" aria-live="polite">
          {shipping.loading ? "Updating shipping for your PIN code…" : shipping.error || (shipping.quote ? `Delivery PIN code: ${form.pincode}` : "Enter your delivery PIN code to calculate shipping and your total.")}
          {shipping.error && <button type="button" onClick={shipping.refresh} disabled={loading} className={styles.textButton}>Retry shipping</button>}
        </div>
        {shipping.quote && <div className={styles.delivery}>
          <h3>Estimated delivery</h3>
          <p>{formatDeliveryEstimate(shipping.quote.estimatedDeliveryDays) || "Delivery estimate unavailable."}</p>
          <p className={styles.finePrint}>Preparation and personalisation time is additional.</p>
        </div>}
        {currency !== "INR" && (
          <p className={styles.paymentHelp}>
            Prices in {currency} are estimates. {shipping.quote
              ? `You will be charged ${chargedMoney(shipping.quote.totalPaise / 100)} INR.`
              : "Payment is charged in INR."} Your bank's exchange rate may differ.
          </p>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" disabled={loading || statesLoading || citiesLoading || !shipping.quote || shipping.loading} className={styles.payButton}>{loading ? "Processing…" : "Pay Now"}</button>
        <p className={styles.paymentHelp}>Payment is completed securely through Razorpay.</p>
      </aside>
    </form>
  );
}
