"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Truck } from "lucide-react";
import { formatDeliveryEstimate } from "@/lib/shipping";
import {
  DELIVERY_COUNTRIES,
  getDeliveryCountry,
  getPostalCodeConfig,
  isValidPostalCode,
  normalizePostalCode,
  normalizePostalCodeInput,
  postalCodeError,
} from "@/lib/postal-address";
import { useCart } from "./CartProvider";
import { useShippingQuote } from "./useShippingQuote";

type Props = { slug: string; itemCode?: string; quantity: number };

export default function ProductDeliveryCheck({
  slug,
  itemCode,
  quantity,
}: Props) {
  const { deliveryPincode, deliveryCountry, setDeliveryDestination } =
    useCart();
  const id = useId();
  const edited = useRef(false);
  const [pincode, setPincode] = useState(deliveryPincode);
  const [country, setCountry] = useState(deliveryCountry);
  const [checked, setChecked] = useState<{
    country: string;
    pincode: string;
  } | null>(null);
  const [validationError, setValidationError] = useState("");
  const postal = getPostalCodeConfig(country);
  const shipping = useShippingQuote(
    checked ? [{ slug, itemCode, quantity }] : [],
    checked?.pincode ?? "",
    { service: "standard", country: checked?.country ?? country },
  );
  const estimate = formatDeliveryEstimate(
    shipping.quote?.estimatedDeliveryDays,
  );

  // Cart storage hydrates after the first render; only prefill an untouched input.
  useEffect(() => {
    if (!edited.current) {
      setPincode(deliveryPincode);
      setCountry(deliveryCountry);
      setChecked((current) =>
        current &&
        (current.country !== deliveryCountry ||
          current.pincode !==
            normalizePostalCode(deliveryPincode, deliveryCountry))
          ? null
          : current,
      );
      setValidationError("");
    }
  }, [deliveryPincode, deliveryCountry]);

  useEffect(() => {
    if (shipping.quote)
      setDeliveryDestination(
        shipping.quote.country ?? "IN",
        shipping.quote.pincode,
      );
  }, [shipping.quote, setDeliveryDestination]);

  function checkDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPostalCode(pincode, country)) {
      setValidationError(postalCodeError(country));
      setChecked(null);
      return;
    }
    setValidationError("");
    const normalized = normalizePostalCode(pincode, country);
    setPincode(normalized);
    setDeliveryDestination(country, normalized);
    if (checked?.pincode === normalized && checked.country === country)
      shipping.refresh();
    else setChecked({ country, pincode: normalized });
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="mt-6 rounded-2xl border border-gold/30 bg-white p-4 sm:p-5"
    >
      <h3
        id={`${id}-title`}
        className="flex items-center gap-2 text-base font-semibold text-carbon"
      >
        <Truck size={20} aria-hidden="true" />
        Check delivery time
      </h3>
      <p
        id={`${id}-help`}
        className="mt-2 text-sm leading-relaxed text-carbon/70"
      >
        Choose your country and enter your postal code to check delivery for the
        selected quantity.
      </p>
      <form onSubmit={checkDelivery} noValidate className="mt-4">
        <label
          htmlFor={`${id}-country`}
          className="mb-2 block text-sm font-semibold text-carbon"
        >
          Country / region
        </label>
        <select
          id={`${id}-country`}
          name="delivery-country"
          autoComplete="country"
          value={country}
          onChange={(event) => {
            edited.current = true;
            setCountry(event.target.value);
            setPincode("");
            setChecked(null);
            setValidationError("");
          }}
          className="mb-4 w-full rounded-xl border border-gold/40 bg-white px-3 py-2.5 text-base text-carbon outline-none focus:border-carbon focus:ring-1 focus:ring-carbon"
        >
          {DELIVERY_COUNTRIES.map((destination) => (
            <option key={destination.code} value={destination.code}>
              {destination.name}
            </option>
          ))}
        </select>
        <label
          htmlFor={`${id}-pincode`}
          className="mb-2 block text-sm font-semibold text-carbon"
        >
          {postal.label}
          {!postal.required && " (optional)"}
        </label>
        <div className="flex gap-2">
          <input
            id={`${id}-pincode`}
            name="delivery-pincode"
            type="text"
            inputMode={postal.inputMode}
            autoComplete="postal-code"
            required={postal.required}
            maxLength={postal.maxLength}
            value={pincode}
            placeholder={postal.placeholder}
            aria-describedby={`${id}-help${validationError ? ` ${id}-error` : ""}`}
            aria-invalid={Boolean(validationError)}
            onChange={(event) => {
              edited.current = true;
              setPincode(normalizePostalCodeInput(event.target.value, country));
              setChecked(null);
              setValidationError("");
            }}
            className="min-w-0 flex-1 rounded-xl border border-gold/40 bg-white px-3 py-2.5 text-base text-carbon outline-none focus:border-carbon focus:ring-1 focus:ring-carbon"
          />
          <button
            type="submit"
            disabled={shipping.loading}
            className="shrink-0 rounded-xl bg-carbon px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gold hover:text-carbon disabled:cursor-wait disabled:opacity-60"
          >
            {shipping.loading
              ? "Checking…"
              : shipping.error
                ? "Try again"
                : "Check"}
          </button>
        </div>
        {validationError && (
          <p
            id={`${id}-error`}
            role="alert"
            className="mt-3 text-sm text-red-700"
          >
            {validationError}
          </p>
        )}
      </form>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="text-sm leading-relaxed text-carbon"
      >
        {shipping.loading && (
          <p className="mt-3">
            Checking delivery to{" "}
            {[checked?.pincode, getDeliveryCountry(country)?.name]
              .filter(Boolean)
              .join(", ")}
            …
          </p>
        )}
        {shipping.error && (
          <p className="mt-3 text-red-700">
            {shipping.error}{" "}
            <Link
              href={`/contact?product=${encodeURIComponent(slug)}`}
              className="font-semibold underline underline-offset-2"
            >
              Contact us
            </Link>
          </p>
        )}
        {shipping.quote && (
          <div className="mt-4 rounded-xl bg-gold/10 px-3 py-3">
            <p className="font-semibold">
              {shipping.quote.quoteScope === "country"
                ? "Shipping estimate for "
                : "Delivery available to "}
              {[
                shipping.quote.quoteScope === "country"
                  ? ""
                  : shipping.quote.pincode,
                getDeliveryCountry(shipping.quote.country ?? "IN")?.name,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            {shipping.quote.quoteScope === "country" && (
              <p className="mt-1">
                This country-level estimate does not confirm delivery to your
                exact address. Contact us to arrange international shipping.
              </p>
            )}
            <p className="mt-1">
              {estimate ? (
                <>
                  Estimated delivery: <strong>{estimate}</strong>
                </>
              ) : (
                "An estimated delivery time is not available yet."
              )}
            </p>
          </div>
        )}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-carbon/70">
        Preparation and personalisation time is additional. Delivery times are
        estimates.
      </p>
    </section>
  );
}
