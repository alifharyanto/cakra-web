import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import {
  fulfillPaidCheckout,
  markCheckoutFailedOrExpired,
} from "@/src/lib/checkout-fulfill";
import {
  getMidtransTransactionStatus,
  isMidtransConfigured,
  isMidtransPaidStatus,
} from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ session: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { session: sessionToken } = await context.params;
  const checkout = await prisma.checkoutSession.findUnique({
    where: { sessionToken },
  });

  if (!checkout) {
    return NextResponse.json(
      { error: "Sesi checkout tidak ditemukan." },
      { status: 404 }
    );
  }
  if (checkout.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse();
  }

  if (
    checkout.status === "WAITING_PAYMENT" &&
    checkout.midtransOrderId &&
    isMidtransConfigured()
  ) {
    try {
      const mt = await getMidtransTransactionStatus(checkout.midtransOrderId);
      if (isMidtransPaidStatus(mt.transactionStatus, mt.fraudStatus)) {
        const order = await fulfillPaidCheckout({
          midtransOrderId: checkout.midtransOrderId,
          midtransTransactionId: mt.transactionId,
          midtransStatus: mt.transactionStatus,
        });
        return NextResponse.json({
          status: "PAID",
          orderId: order?.id ?? checkout.orderId,
          itemType: checkout.itemType,
        });
      }
      if (mt.transactionStatus === "expire") {
        await markCheckoutFailedOrExpired({
          midtransOrderId: checkout.midtransOrderId,
          midtransStatus: mt.transactionStatus,
          nextStatus: "EXPIRED",
        });
        return NextResponse.json({ status: "EXPIRED", itemType: checkout.itemType });
      }
      if (["cancel", "deny"].includes(mt.transactionStatus)) {
        await markCheckoutFailedOrExpired({
          midtransOrderId: checkout.midtransOrderId,
          midtransStatus: mt.transactionStatus,
          nextStatus: "FAILED",
        });
        return NextResponse.json({ status: "FAILED", itemType: checkout.itemType });
      }
    } catch {
      // Abaikan error sementara saat polling status Midtrans
    }
  }

  return NextResponse.json({
    status: checkout.status,
    orderId: checkout.orderId,
    itemType: checkout.itemType,
  });
}
