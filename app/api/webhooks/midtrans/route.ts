import { NextResponse } from "next/server";
import {
  fulfillPaidCheckout,
  markCheckoutFailedOrExpired,
} from "@/src/lib/checkout-fulfill";
import {
  isMidtransPaidStatus,
  verifyMidtransSignature,
} from "@/src/lib/midtrans";
import { isDatabaseConfigured } from "@/src/lib/prisma";
import {
  fulfillPaidTagihan,
  markTagihanFailedOrExpired,
} from "@/src/lib/tagihan";

interface MidtransWebhookPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_id?: string;
  transaction_status: string;
  fraud_status?: string;
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DB unavailable" }, { status: 503 });
  }

  try {
    const body = (await request.json()) as MidtransWebhookPayload;
    const isValid = verifyMidtransSignature({
      orderId: body.order_id,
      statusCode: body.status_code,
      grossAmount: body.gross_amount,
      signatureKey: body.signature_key,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid Midtrans signature" },
        { status: 403 }
      );
    }

    const isTagihan = body.order_id.startsWith("TGH-");

    if (isMidtransPaidStatus(body.transaction_status, body.fraud_status)) {
      if (isTagihan) {
        await fulfillPaidTagihan({
          midtransOrderId: body.order_id,
          midtransTransactionId: body.transaction_id,
          midtransStatus: body.transaction_status,
        });
      } else {
        await fulfillPaidCheckout({
          midtransOrderId: body.order_id,
          midtransTransactionId: body.transaction_id,
          midtransStatus: body.transaction_status,
        });
      }
    } else if (body.transaction_status === "expire") {
      if (isTagihan) {
        await markTagihanFailedOrExpired({
          midtransOrderId: body.order_id,
          nextStatus: "EXPIRED",
        });
      } else {
        await markCheckoutFailedOrExpired({
          midtransOrderId: body.order_id,
          midtransStatus: body.transaction_status,
          nextStatus: "EXPIRED",
        });
      }
    } else if (["cancel", "deny"].includes(body.transaction_status)) {
      if (isTagihan) {
        await markTagihanFailedOrExpired({
          midtransOrderId: body.order_id,
          nextStatus: "CANCELLED",
        });
      } else {
        await markCheckoutFailedOrExpired({
          midtransOrderId: body.order_id,
          midtransStatus: body.transaction_status,
          nextStatus: "FAILED",
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Midtrans webhook error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
