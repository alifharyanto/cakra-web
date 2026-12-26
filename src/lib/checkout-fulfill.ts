import { prisma } from "./prisma";
import { generateCode } from "./format";
import {
  DEFAULT_WORKFLOW_STEPS,
  generateProjectPublicId,
  resolveSummarySentence,
} from "./project-progress";

export async function fulfillPaidCheckout(params: {
  midtransOrderId: string;
  midtransTransactionId?: string;
  midtransStatus: string;
}) {
  const session = await prisma.checkoutSession.findUnique({
    where: { midtransOrderId: params.midtransOrderId },
    include: {
      user: true,
      product: true,
      pricingTier: true,
    },
  });

  if (!session) return null;

  // Idempotent: jika sudah lunas, jangan buat proyek duplikat
  if (session.status === "PAID" && session.orderId) {
    return prisma.order.findUnique({
      where: { id: session.orderId },
      include: { project: true },
    });
  }

  const paidAt = new Date();

  const updatedOrder = await prisma.$transaction(async (tx) => {
    await tx.checkoutSession.update({
      where: { id: session.id },
      data: {
        status: "PAID",
        midtransTransactionId:
          params.midtransTransactionId || session.midtransTransactionId,
      },
    });

    if (!session.orderId) {
      return null;
    }

    const order = await tx.order.update({
      where: { id: session.orderId },
      data: {
        status: "PAID",
        midtransStatus: params.midtransStatus,
        midtransTransactionId:
          params.midtransTransactionId || undefined,
        paidAt,
      },
    });

    // Jika Jasa Website -> buat otomatis proyek klien di ClientProject
    if (session.itemType === "WEB_SERVICE") {
      const existingProject = await tx.clientProject.findUnique({
        where: { orderId: order.id },
      });

      if (!existingProject) {
        await tx.clientProject.create({
          data: {
            publicId: generateProjectPublicId(),
            code: generateCode("CW"),
            userId: session.userId,
            orderId: order.id,
            title:
              session.websiteName?.trim() ||
              `Proyek ${session.pricingTier?.name || "Website"}`,
            websiteName: session.websiteName?.trim() || null,
            description: session.projectDescription?.trim() || null,
            contactName: session.contactName || session.user.name,
            contactEmail: session.contactEmail || session.user.email,
            contactWhatsapp: session.contactWhatsapp || session.user.phone,
            packageName: session.pricingTier?.name || order.itemTitle,
            status: "DESIGN",
            workflowSteps: DEFAULT_WORKFLOW_STEPS,
            currentStepIndex: 0,
            scheduleConfirmed: false,
            progress: 0,
            statusLabel: resolveSummarySentence({
              scheduleConfirmed: false,
              status: "DESIGN",
              progress: 0,
            }),
          },
        });
      }
    }

    return order;
  });

  return updatedOrder;
}

export async function markCheckoutFailedOrExpired(params: {
  midtransOrderId: string;
  midtransStatus: string;
  nextStatus: "EXPIRED" | "FAILED";
}) {
  const session = await prisma.checkoutSession.findUnique({
    where: { midtransOrderId: params.midtransOrderId },
  });
  if (!session || session.status === "PAID") return;

  await prisma.$transaction([
    prisma.checkoutSession.update({
      where: { id: session.id },
      data: { status: params.nextStatus },
    }),
    ...(session.orderId
      ? [
          prisma.order.update({
            where: { id: session.orderId },
            data: {
              status: params.nextStatus === "EXPIRED" ? "EXPIRED" : "CANCELLED",
              midtransStatus: params.midtransStatus,
            },
          }),
        ]
      : []),
  ]);
}
