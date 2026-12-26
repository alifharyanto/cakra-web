import { Suspense } from "react";
import { CakraWebApp } from "@/src/components/CakraWebApp";
import { getPublicCmsData } from "@/src/lib/cms";

async function HomeWithCms() {
  const cms = await getPublicCmsData();
  return (
    <CakraWebApp
      products={cms.products}
      pricingTiers={cms.pricingTiers}
      faqs={cms.faqs}
      testimonials={cms.testimonials}
      settings={cms.settings}
    />
  );
}

export default function Home() {
  return (
    <Suspense fallback={<CakraWebApp />}>
      <HomeWithCms />
    </Suspense>
  );
}
