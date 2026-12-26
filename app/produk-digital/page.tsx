import { Suspense } from "react";
import { DigitalProductsPage } from "@/src/components/DigitalProductsPage";
import { getPublicCmsData } from "@/src/lib/cms";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Produk Digital Siap Pakai | CakraWeb",
  description:
    "Template website, sistem kasir web, starter kit toko online QRIS, dan UI kit siap pakai untuk bisnis Indonesia.",
};

async function ProductsWithCms() {
  const cms = await getPublicCmsData();
  return <DigitalProductsPage products={cms.products} />;
}

export default function ProdukDigitalRoute() {
  return (
    <Suspense fallback={<DigitalProductsPage />}>
      <ProductsWithCms />
    </Suspense>
  );
}
