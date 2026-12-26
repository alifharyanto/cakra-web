import crypto from "crypto";
import { prisma } from "./prisma";
import {
  getTagihanPaymentMethod,
  parseTagihanPaymentData,
} from "./tagihan-payments";

const CODE_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function generateTagihanCode(length = 15): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return out;
}

export async function fulfillPaidTagihan(params: {
  midtransOrderId: string;
  midtransTransactionId?: string;
  midtransStatus: string;
}) {
  const invoice = await prisma.customInvoice.findUnique({
    where: { midtransOrderId: params.midtransOrderId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
  if (!invoice) return null;
  if (invoice.status === "PAID") return invoice;

  const paidAt = new Date();

  return prisma.$transaction(async (tx) => {
    let orderId = invoice.orderId;
    if (!orderId) {
      const customerName =
        invoice.recipientName?.trim() || invoice.user?.name || "Pelanggan";
      const customerEmail = invoice.user?.email || "tagihan@cakraweb.id";
      const payData = parseTagihanPaymentData(
        invoice.qrString,
        invoice.qrisUrl,
        invoice.amount
      );
      const methodMeta = payData ? getTagihanPaymentMethod(payData.method) : null;
      const orderPaymentMethod =
        methodMeta?.group === "va"
          ? "VA"
          : methodMeta?.group === "store"
          ? "TRANSFER"
          : "QRIS";
      const feeAmount = payData?.fee ? Math.max(0, Math.round(payData.fee)) : 0;
      const totalAmount = invoice.amount + feeAmount;

      const order = await tx.order.create({
        data: {
          invoiceNumber: invoice.invoiceNumber,
          userId: invoice.userId,
          itemTitle: `Tagihan: ${invoice.details.slice(0, 80)}`,
          itemCategory: "Tagihan",
          customerName,
          customerEmail,
          customerPhone: invoice.user?.phone || null,
          baseAmount: invoice.amount,
          addonsAmount: feeAmount,
          amount: totalAmount,
          paymentMethod: orderPaymentMethod,
          status: "PAID",
          midtransOrderId: invoice.midtransOrderId,
          midtransTransactionId: params.midtransTransactionId || undefined,
          midtransStatus: params.midtransStatus,
          qrisUrl: payData?.qrisUrl || invoice.qrisUrl,
          paidAt,
          notes: methodMeta
            ? `${invoice.details}\n\nMetode: ${methodMeta.orderPaymentLabel}`
            : invoice.details,
        },
        select: { id: true },
      });
      orderId = order.id;
    }

    return tx.customInvoice.update({
      where: { id: invoice.id },
      data: {
        status: "PAID",
        midtransTransactionId:
          params.midtransTransactionId || invoice.midtransTransactionId,
        orderId,
        paidAt,
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });
  });
}

export async function markTagihanFailedOrExpired(params: {
  midtransOrderId: string;
  nextStatus: "EXPIRED" | "CANCELLED";
}) {
  const invoice = await prisma.customInvoice.findUnique({
    where: { midtransOrderId: params.midtransOrderId },
  });
  if (!invoice || invoice.status === "PAID") return;

  await prisma.customInvoice.update({
    where: { id: invoice.id },
    data: { status: params.nextStatus },
  });
}
