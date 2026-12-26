import { NextResponse } from "next/server";
import { databaseUnavailableResponse } from "@/src/lib/auth";
import {
  getMidtransTransactionStatus,
  isMidtransConfigured,
  isMidtransPaidStatus,
} from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import {
  fulfillPaidTagihan,
  markTagihanFailedOrExpired,
} from "@/src/lib/tagihan";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  const { code } = await context.params;
  const invoice = await prisma.customInvoice.findUnique({ where: { code } });
  if (!invoice) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (invoice.status === "PAID") {
    return NextResponse.json({
      status: "PAID",
      paidAt: invoice.paidAt,
      invoiceNumber: invoice.invoiceNumber,
      midtransOrderId: invoice.midtransOrderId,
    });
  }

  if (invoice.midtransOrderId && isMidtransConfigured()) {
    try {
      const mt = await getMidtransTransactionStatus(invoice.midtransOrderId);
      if (isMidtransPaidStatus(mt.transactionStatus, mt.fraudStatus)) {
        const paid = await fulfillPaidTagihan({
          midtransOrderId: invoice.midtransOrderId,
          midtransTransactionId: mt.transactionId,
          midtransStatus: mt.transactionStatus,
        });
        return NextResponse.json({
          status: "PAID",
          paidAt: paid?.paidAt ?? new Date().toISOString(),
          invoiceNumber: invoice.invoiceNumber,
          midtransOrderId: invoice.midtransOrderId,
        });
      }
      if (mt.transactionStatus === "expire") {
        await markTagihanFailedOrExpired({
          midtransOrderId: invoice.midtransOrderId,
          nextStatus: "EXPIRED",
        });
        return NextResponse.json({ status: "EXPIRED" });
      }
      if (["cancel", "deny"].includes(mt.transactionStatus)) {
        await markTagihanFailedOrExpired({
          midtransOrderId: invoice.midtransOrderId,
          nextStatus: "CANCELLED",
        });
        return NextResponse.json({ status: "CANCELLED" });
      }
    } catch {
      // Tetap kembalikan status saat ini bila polling Midtrans sementara gagal
    }
  }

  return NextResponse.json({
    status: invoice.status,
    paidAt: invoice.paidAt,
    invoiceNumber: invoice.invoiceNumber,
    midtransOrderId: invoice.midtransOrderId,
  });
}
