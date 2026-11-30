export interface GoogleCustomerReviewsOptIn {
  merchant_id: number;
  order_id: string;
  email: string;
  delivery_country: string;
  estimated_delivery_date: string;
}

const MERCHANT_ID = 5898273309;
// Business-selected total lead time, including preparation, printing and transit.
const DELIVERY_CALENDAR_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Build only from the stored order, after receipt authorization on the server. */
export function buildGoogleCustomerReviewsOptIn(order: {
  id: string;
  email: string;
  country: string;
  paidAt: string | null;
  paymentStatus: string;
  paymentMode: unknown;
}): GoogleCustomerReviewsOptIn | null {
  if (
    order.paymentStatus !== "paid" ||
    order.paymentMode !== "live" ||
    !order.paidAt
  )
    return null;
  if (!order.id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email.trim()))
    return null;
  // Online checkout currently supports India only. Never guess another country's code.
  if (!["india", "in"].includes(order.country.trim().toLowerCase()))
    return null;

  const paidAt = Date.parse(order.paidAt);
  const delivery = new Date(paidAt + DELIVERY_CALENDAR_DAYS * DAY_MS);
  if (!Number.isFinite(delivery.getTime())) return null;
  // Use the business calendar, even when payment occurs after midnight IST but before UTC midnight.
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(delivery);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value;
  const estimatedDeliveryDate = `${part("year")}-${part("month")}-${part("day")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(estimatedDeliveryDate)) return null;

  return {
    merchant_id: MERCHANT_ID,
    order_id: order.id,
    email: order.email.trim(),
    delivery_country: "IN",
    estimated_delivery_date: estimatedDeliveryDate,
  };
}
