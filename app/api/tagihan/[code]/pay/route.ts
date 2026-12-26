import { NextResponse } from "next/server";
import { z } from "zod";
import { databaseUnavailableResponse } from "@/src/lib/auth";
import {
  createMidtransTagihanCharge,
  isMidtransConfigured,
} from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import {
  calculateTagihanFee,
  parseTagihanPaymentData,
  type TagihanPaymentData,
  type TagihanPaymentMethodId,
} from "@/src/lib/tagihan-payments";

const payBodySchema = z.object({
  method: z
    .enum([
      "qris",
      "gopay",
      "bca_va",
      "bni_va",
      "bri_va",
      "mandiri_va",
      "permata_va",
      "alfamart",
      "indomaret",
    ])
    .default("qris"),
  forceNew: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  let method: TagihanPaymentMethodId = "qris";
  let forceNew = false;
  try {
    const raw = await request.text();
    if (raw.trim()) {
      const parsed = payBodySchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Metode pembayaran tidak valid." },
          { status: 400 }
        );
      }
      method = parsed.data.method;
      forceNew = Boolean(parsed.data.forceNew);
    }
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const { code } = await context.params;
  const invoice = await prisma.customInvoice.findUnique({
    where: { code },
    include: {
      user: { select: { name: true, email: true, phone: true } },
    },
  });

  if (!invoice) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (invoice.status === "PAID") {
    return NextResponse.json({
      status: "PAID",
      qrisUrl: invoice.qrisUrl,
      paymentData: parseTagihanPaymentData(
        invoice.qrString,
        invoice.qrisUrl,
        invoice.amount
      ),
    });
  }

  if (!isMidtransConfigured()) {
    return NextResponse.json(
      { error: "Pembayaran Midtrans belum dikonfigurasi." },
      { status: 503 }
    );
  }

  // Reuse transaksi pending jika metode sama dan belum diminta buat ulang
  const existingData = parseTagihanPaymentData(
    invoice.qrString,
    invoice.qrisUrl,
    invoice.amount
  );
  if (
    !forceNew &&
    invoice.status === "PENDING" &&
    invoice.midtransOrderId &&
    existingData &&
    existingData.method === method
  ) {
    return NextResponse.json({
      status: invoice.status,
      midtransOrderId: invoice.midtransOrderId,
      qrisUrl: existingData.qrisUrl ?? invoice.qrisUrl,
      paymentData: existingData,
    });
  }

  try {
    const feeCalc = calculateTagihanFee(invoice.amount, method);
    const midtransOrderId = `TGH-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()}`;

    const origin = request.headers.get("origin") || "";
    const callbackUrl = origin
      ? `${origin}/tagihan/${encodeURIComponent(invoice.code)}`
      : undefined;

    const charge = await createMidtransTagihanCharge({
      orderId: midtransOrderId,
      method,
      baseAmount: feeCalc.baseAmount,
      feeAmount: feeCalc.fee,
      itemId: invoice.code,
      itemName: invoice.details.slice(0, 48) || "Tagihan CakraWeb",
      customerName:
        invoice.recipientName?.trim() || invoice.user?.name || "Pelanggan",
      customerEmail: invoice.user?.email || "tagihan@cakraweb.id",
      customerPhone: invoice.user?.phone || null,
      callbackUrl,
      expiryMinutes: method === "alfamart" || method === "indomaret" ? 1440 : 60,
    });

    const paymentData: TagihanPaymentData = {
      method,
      fee: feeCalc.fee,
      baseFee: feeCalc.baseFee,
      vat: feeCalc.vat,
      totalAmount: feeCalc.totalAmount,
      qrisUrl: charge.qrisUrl,
      qrString: charge.qrString,
      deeplinkUrl: charge.deeplinkUrl,
      vaNumber: charge.vaNumber,
      bank: charge.bank,
      billerCode: charge.billerCode,
      billKey: charge.billKey,
      paymentCode: charge.paymentCode,
      store: charge.store,
      expiryTime: charge.expiryTime,
    };

    await prisma.customInvoice.update({
      where: { id: invoice.id },
      data: {
        midtransOrderId: charge.orderId,
        midtransTransactionId: charge.transactionId || null,
        qrisUrl: charge.qrisUrl,
        qrString: JSON.stringify(paymentData),
        status: "PENDING",
      },
    });

    return NextResponse.json({
      status: "PENDING",
      midtransOrderId: charge.orderId,
      qrisUrl: charge.qrisUrl,
      paymentData,
    });
  } catch (err) {
    console.error("Tagihan Midtrans pay error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat kode pembayaran Midtrans.",
      },
      { status: 502 }
    );
  }
}
