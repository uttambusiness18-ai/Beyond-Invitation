import JsonLd from "@/components/seo/JsonLd";
import WholesaleHero from "@/components/wholesale/WholesaleHero";
import PartnerBenefits from "@/components/wholesale/PartnerBenefits";
import WholesaleSampleKit from "@/components/wholesale/WholesaleSampleKit";
import WholesaleGuide from "@/components/wholesale/WholesaleGuide";
import {
  getWholesaleMetadata,
  getWholesaleStructuredData,
} from "@/lib/wholesale-seo";

export const metadata = getWholesaleMetadata();

export default function WholesalePage() {
  return (
    <>
      <JsonLd data={getWholesaleStructuredData()} />
      <WholesaleHero />
      <PartnerBenefits />
      <WholesaleSampleKit />
      <WholesaleGuide />
    </>
  );
}
