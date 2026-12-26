import { Suspense } from "react";
import { redirect } from "next/navigation";

async function RedirectInner({
  params,
}: {
  params: Promise<{ invoiceNumber: string }>;
}) {
  const { invoiceNumber } = await params;
  redirect(`/transaksi/client/${invoiceNumber}`);
  return null;
}

export default function OldInvoiceRedirect({
  params,
}: {
  params: Promise<{ invoiceNumber: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectInner params={params} />
    </Suspense>
  );
}
