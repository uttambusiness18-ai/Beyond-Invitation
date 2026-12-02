import type { Metadata } from "next";
import WholesaleHero from "@/components/wholesale/WholesaleHero";

export const metadata: Metadata = {
  title: "Wholesale & Trade",
  description:
    "Partner with Beyond Invitation for wedding cards, invitation boxes and celebration stationery. Wholesale and trade enquiries for dealers, retailers and resellers.",
  robots: { index: false, follow: true },
};

export default function WholesalePage() {
  return <WholesaleHero />;
}
