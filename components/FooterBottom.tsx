import {
  BUSINESS_ADDRESS,
  LEGAL_COMPANY_NAME,
  SITE_NAME,
  getSiteUrl,
} from "@/lib/site-config";
import FooterPaymentMethods from "./FooterPaymentMethods";

export default function FooterBottom() {
  const year = new Intl.DateTimeFormat("en", {
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  // Google's current deep link accepts the publication's domain, not a subdirectory.
  const googleFavoritesUrl = `https://www.google.com/preferences/favorites?q=${encodeURIComponent(new URL(getSiteUrl()).hostname)}`;

  return (
    <div className="relative bg-white px-5 pb-8 pt-12 text-[#171717] sm:px-8 sm:pt-[70px]">
      <div className="mx-auto max-w-[1500px]">
        <div className="flex flex-col gap-5 rounded-2xl border border-[#d3d6df] px-6 py-[18px] md:flex-row md:items-center md:justify-between md:gap-8">
          <div className="min-w-0">
            <p className="text-base font-medium leading-5 tracking-[0.025em]">
              Follow {SITE_NAME} on Google
            </p>
            <p className="mt-1 text-sm leading-5 tracking-[0.025em] text-[#55515c]">
              Add {SITE_NAME} to your favorites on Google to see our content and wedding inspiration more often.
            </p>
          </div>
          <a
            href={googleFavoritesUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Add ${SITE_NAME} to favorites on Google (opens in a new tab)`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-full border border-[#d6d9e0] bg-white px-[18px] py-2.5 text-center text-sm font-medium leading-5 tracking-[0.025em] shadow-sm transition-colors hover:bg-[#fafafa] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4285f4] sm:min-w-[302px] md:self-center"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
              <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38c-.23 1.25-.94 2.31-2.01 3.02v2.51h3.25c1.9-1.75 2.98-4.33 2.98-7.36Z" />
              <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.25-2.51c-.9.6-2.05.96-3.37.96-2.6 0-4.81-1.76-5.6-4.12H3.04v2.59A10 10 0 0 0 12 22Z" />
              <path fill="#FBBC05" d="M6.4 13.91a6 6 0 0 1 0-3.82V7.5H3.04a10 10 0 0 0 0 9l3.36-2.59Z" />
              <path fill="#EA4335" d="M12 5.97c1.47 0 2.79.5 3.83 1.5l2.87-2.88A9.61 9.61 0 0 0 12 2a10 10 0 0 0-8.96 5.5l3.36 2.59A5.99 5.99 0 0 1 12 5.97Z" />
            </svg>
            Add to favorites on Google
          </a>
        </div>

        <div className="mt-7 flex min-h-[74px] flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
          <p className="max-w-[900px] self-start text-xs leading-[22px] tracking-[0.025em] text-[#57525e]">
            &copy; {year}, {SITE_NAME}. {LEGAL_COMPANY_NAME} {BUSINESS_ADDRESS.streetAddress}.
            <br />
            {BUSINESS_ADDRESS.addressLocality} - {BUSINESS_ADDRESS.postalCode}
          </p>
          <FooterPaymentMethods />
        </div>
      </div>
    </div>
  );
}
