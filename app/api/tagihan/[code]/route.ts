import { NextResponse } from "next/server";
import { databaseUnavailableResponse } from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { parseTagihanPaymentData } from "@/src/lib/tagihan-payments";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  const { code } = await context.params;
  const invoice = await prisma.customInvoice.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      invoiceNumber: true,
      recipientName: true,
      details: true,
      amount: true,
      status: true,
      midtransOrderId: true,
      qrisUrl: true,
      qrString: true,
      paidAt: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
    },
  });

  if (!invoice) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  const paymentData = parseTagihanPaymentData(
    invoice.qrString,
    invoice.qrisUrl,
    invoice.amount
  );

  return NextResponse.json({
    invoice: {
      code: invoice.code,
      invoiceNumber: invoice.invoiceNumber,
      recipientName: invoice.recipientName || invoice.user?.name || null,
      recipientEmail: invoice.user?.email || null,
      details: invoice.details,
      amount: invoice.amount,
      status: invoice.status,
      midtransOrderId: invoice.midtransOrderId,
      qrisUrl: paymentData?.qrisUrl ?? invoice.qrisUrl,
      paymentData,
      paidAt: invoice.paidAt,
      createdAt: invoice.createdAt,
    },
  });
}
