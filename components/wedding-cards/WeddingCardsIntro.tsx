import Link from "next/link";
import { WEDDING_COLLECTION_LINKS } from "@/lib/wedding-cards-content";

export function WeddingCardsBreadcrumb() {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ink-mid">
      <ol className="flex flex-wrap items-center gap-2">
        <li><Link href="/" className="underline-offset-4 hover:text-maroon hover:underline">Home</Link></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page">Wedding Cards</li>
      </ol>
    </nav>
  );
}

/** Inline content uses the existing collection introduction paragraph and styles. */
export function WeddingCardsIntro() {
  return (
    <>
      Explore traditional and contemporary Indian wedding invitations, from affordable designs to premium cards. Browse{" "}
      {WEDDING_COLLECTION_LINKS.map((collection, index) => (
        <span key={collection.href}>
          {index > 0 ? index === WEDDING_COLLECTION_LINKS.length - 1 ? " and " : ", " : ""}
          <Link href={collection.href} className="text-maroon underline underline-offset-4 hover:text-carbon">{collection.label}</Link>
        </span>
      ))}
      , with delivery across India.
    </>
  );
}
