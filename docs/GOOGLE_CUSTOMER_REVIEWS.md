# Google Customer Reviews opt-in

Merchant Center account **5898273309** is configured in `lib/google-customer-reviews.ts`. No API key, new environment variable or database migration is needed.

The shared payment result component loads Google's survey opt-in after `/api/orders/receipt` returns an authorized, paid, live order. Both `/checkout/success` and `/checkout/failed` support this: a delayed payment can become confirmed on either page. Pending, inaccessible, test and legacy orders without a known live payment mode do not load the module. Receipt access still requires the private receipt token or the signed-in order owner.

The server supplies the saved website order UUID, customer email and delivery country (`India` → `IN`). The estimated delivery date is **21 calendar days after the saved payment date**, using the Asia/Kolkata calendar. This is the business-selected total estimate, including preparation, printing and transit; the courier quote is not added again. Reopening the receipt does not move the date. If the total delivery promise changes, update `DELIVERY_CALENDAR_DAYS` in `lib/google-customer-reviews.ts`.

Optional product GTINs are omitted because checkout snapshots contain design/item codes, not verified GTINs. Missing or invalid required details suppress the module rather than sending placeholders.

Google displays its own participation choice. Cookie preferences do not automatically accept or decline the survey. The privacy policy and cookie notice disclose the order information sent to Google to display the opt-in. The client avoids duplicate renders for the same order in one page lifetime; it does not persist an assumed survey choice. A blocked or failed Google script does not interrupt the order confirmation.

## Deployment and verification

- Deploy the application to the storefront's HTTPS domain. Cart, checkout and confirmation use relative routes on that domain. Next.js supplies the HTML5 doctype; do not add another doctype inside a React component.
- Confirm Google Customer Reviews is enabled for account 5898273309 and the storefront domain in Merchant Center. Follow [Google's integration instructions](https://support.google.com/merchants/answer/14629205) and [program policies](https://support.google.com/merchants/topic/7105962).
- After a genuine live purchase, open its authorized confirmation page on the deployed domain. Check that Google's opt-in appears unobscured on desktop and mobile, and that its order ID, email, `IN` country and delivery date match the receipt. Do not submit fake purchases to Google for verification.
- A direct success URL with no receipt access, pending payment, Razorpay test order or unknown payment mode must not load `apis.google.com/js/platform.js` for this integration.
- Verify a pending payment that becomes paid, refresh the receipt and navigate back to it. Google should render once per order within the same page lifetime. Network or content blockers can prevent the Google UI; the receipt must remain usable.

`node --test tests/google-customer-reviews*.test.cjs` exercises payload/date rules, receipt authorization and the client lifecycle with mocked Google and database calls. It does not verify Merchant Center enrollment or a live Google survey.
