import Link from "@/components/NavigationLink";
import CloudinaryImage from "./CloudinaryImage";
import { BRAND, TAGLINE } from "./siteConfig";
import { CookiePreferencesButton } from "./CookiesConsent";
import { BRAND_LOGO, BUSINESS_DESCRIPTION, CONTACT } from "@/lib/site-config";
import FooterBottom from "./FooterBottom";

const footerColumns = [
  {
    heading: "Explore",
    links: [
      {
        label: "Bengali Wedding Cards",
        href: "/collections/wedding-card-bengali",
      },
      { label: "Our Story", href: "/about" },
      { label: "Wholesale & Trade", href: "/wholesale" },
      { label: "Contact Us", href: "/contact" },
      { label: "Visit Us", href: "/visit-us" },
      { label: "Blogs", href: "/blog" },
      { label: "FAQs", href: "/faq" },
    ],
  },
  {
    heading: "More",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Refund Policy", href: "/refund-policy" },
      { label: "Shipping & Delivery Policy", href: "/shipping-policy" },
      { label: "Terms & Conditions", href: "/terms-and-conditions" },
    ],
  },
];

const socials = [
  {
    label: "Instagram",
    href: CONTACT.instagram,
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17" cy="7" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    href: CONTACT.facebook,
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.25-1.5 1.55-1.5H17V3.6c-.3-.04-1.3-.13-2.5-.13-2.5 0-4.2 1.5-4.2 4.3v2.4H7.6V13h2.7v8h3.2Z" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: CONTACT.youtube,
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.5 12 5.5 12 5.5s-6 0-7.9.6A3 3 0 0 0 2 8.2 31 31 0 0 0 1.7 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.6 7.9.6 7.9.6s6 0 7.9-.6a3 3 0 0 0 2.1-2.1c.3-1.9.3-3.8.3-3.8s0-1.9-.3-3.8ZM10 15V9l5.2 3-5.2 3Z" />
      </svg>
    ),
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/917044815488?text=Hello%20Beyond%20Invitation%2C%20I%20would%20like%20to%20know%20more.",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12.04 2.5c-5.2 0-9.44 4.24-9.44 9.44 0 1.67.44 3.3 1.28 4.74L2.5 21.5l5.06-1.32a9.4 9.4 0 0 0 4.48 1.1c5.2 0 9.44-4.24 9.44-9.44S17.24 2.5 12.04 2.5Zm0 16.98a7.7 7.7 0 0 1-3.95-1.09l-.28-.17-3 .78.8-2.94-.18-.29a7.7 7.7 0 1 1 6.61 3.71Zm4.24-5.73c-.23-.12-1.35-.66-1.56-.74-.21-.08-.36-.12-.51.12-.15.24-.58.74-.71.9-.13.15-.26.17-.49.06a6.2 6.2 0 0 1-1.85-1.14 6.9 6.9 0 0 1-1.34-1.68c-.14-.24-.01-.37.1-.49l.35-.35c.12-.12.16-.2.24-.33.08-.13.04-.24-.02-.34L8.95 8.1c-.1-.24-.2-.4-.41-.49-.21-.08-.46-.06-.7-.06H7.7c-.23 0-.49.12-.67.32-.18.2-.69.67-.69 1.64 0 .96.71 1.9.82 2.03.1.13 1.42 2.16 3.44 3.02.51.22.91.35 1.22.45.51.16.98.14 1.35.08.41-.06.84-.27 1.22-.56.38-.29.57-.67.64-.95.07-.28.07-.52-.06-.7-.13-.18-.25-.19-.47-.3Z" />
      </svg>
    ),
  },
];

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-carbon text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.08),transparent_34%),linear-gradient(135deg,rgba(255,255,255,0.04),transparent_45%)]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-14 sm:px-6 sm:pt-16 md:pt-20 lg:px-8">
        <div className="grid min-w-0 gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 xl:gap-16">
          <div className="min-w-0 sm:col-span-2 lg:col-span-1 lg:border-r lg:border-white/10 lg:pr-8 xl:pr-12">
            <Link
              href="/"
              aria-label={BRAND}
              className="inline-flex focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-carbon"
            >
              <CloudinaryImage
                src={BRAND_LOGO.src}
                alt={BRAND}
                width={208}
                height={156}
                className="h-auto w-52 object-contain"
              />
            </Link>

            <div className="mt-2 flex max-w-full items-center gap-2 sm:gap-3">
              <span className="h-px w-5 shrink-0 bg-[#d6b36a] sm:w-8" />
              <div className="min-w-0 text-center text-sm font-medium uppercase leading-relaxed tracking-[0.06em] text-white/90">
                {TAGLINE}
              </div>
              <span className="h-px w-5 shrink-0 bg-[#d6b36a] sm:w-8" />
            </div>

            <p className="mt-6 max-w-[35ch] text-base leading-relaxed text-white/90">
              {BUSINESS_DESCRIPTION}
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d6b36a]/70 text-[#f0d99b] transition-all hover:bg-[#d6b36a] hover:text-carbon"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {footerColumns.map((col) => (
            <div
              key={col.heading}
              className="min-w-0 lg:border-r lg:border-white/10 lg:pr-6 last:border-r-0 xl:pr-10"
            >
              <h2 className="text-base font-semibold uppercase tracking-[0.08em] text-[#f0d99b]">
                {col.heading}
              </h2>

              <ul className="mt-6 space-y-4">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-3 text-base leading-relaxed text-white/90 transition-colors hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#d6b36a]/60 transition-all group-hover:w-4 group-hover:rounded-full group-hover:bg-[#d6b36a]" />
                      {link.label}
                    </Link>
                  </li>
                ))}
                {col.heading === "More" && (
                  <li>
                    <CookiePreferencesButton />
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="relative mx-auto max-w-7xl px-4 pb-6 text-sm text-white/80 sm:px-6 lg:px-8">
        <a
          href="https://www.exchangerate-api.com"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-white"
        >
          Rates By Exchange Rate API
        </a>
        <span>
          {" "}
          · Converted prices are estimates. Payments are charged in INR.
        </span>
      </div>
      <FooterBottom />
    </footer>
  );
}
