import { NextResponse } from "next/server";
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { normalizeStageKey } from "@/src/lib/project-progress";
import { checkDatabaseHealth, prisma } from "@/src/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const db = await checkDatabaseHealth();
  if (!db.connected) {
    return NextResponse.json({
      db,
      stats: {
        totalRevenue: 0,
        totalOrders: 0,
        pendingOrders: 0,
        totalUsers: 0,
        totalProducts: 0,
        totalPricingTiers: 0,
        openTickets: 0,
        unreadTickets: 0,
        newConsultations: 0,
        activeProjects: 0,
        unconfirmedProjects: 0,
        actionRequiredProjects: 0,
      },
      projectsByStage: {
        DISCOVERY: 0,
        DESIGN: 0,
        DEVELOPMENT: 0,
        REVIEW: 0,
        LIVE: 0,
      },
      recentOrders: [],
      pendingOrdersList: [],
      unconfirmedProjectsList: [],
      recentTickets: [],
    });
  }

  const now = new Date();
  const [
    paidAgg,
    totalOrders,
    pendingOrders,
    totalUsers,
    totalProducts,
    totalPricingTiers,
    openTickets,
    unreadTickets,
    newConsultations,
    allProjects,
    recentOrders,
    pendingOrdersList,
    recentTickets,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { status: "PAID" },
      _sum: { amount: true },
    }),
    prisma.order.count(),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.user.count(),
    prisma.digitalProduct.count(),
    prisma.pricingTier.count(),
    prisma.supportTicket.count({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS"] },
        expiresAt: { gt: now },
      },
    }),
    prisma.supportTicket.count({
      where: {
        unreadForAdmin: { gt: 0 },
        status: { not: "CLOSED" },
      },
    }),
    prisma.consultation.count({ where: { status: "NEW" } }),
    prisma.clientProject.findMany({
      select: {
        id: true,
        code: true,
        title: true,
        websiteName: true,
        status: true,
        scheduleConfirmed: true,
        actionRequired: true,
        progress: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      select: {
        id: true,
        invoiceNumber: true,
        itemTitle: true,
        customerName: true,
        amount: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.order.findMany({
      where: { status: "PENDING" },
      select: {
        id: true,
        invoiceNumber: true,
        itemTitle: true,
        customerName: true,
        amount: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
      take: 5,
    }),
    prisma.supportTicket.findMany({
      where: { status: { not: "CLOSED" } },
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        status: true,
        unreadForAdmin: true,
        expiresAt: true,
        updatedAt: true,
        user: { select: { name: true, email: true } },
      },
      orderBy: [{ unreadForAdmin: "desc" }, { updatedAt: "desc" }],
      take: 5,
    }),
  ]);

  const projectsByStage: Record<string, number> = {
    DISCOVERY: 0,
    DESIGN: 0,
    DEVELOPMENT: 0,
    REVIEW: 0,
    LIVE: 0,
  };
  let activeProjects = 0;
  let unconfirmedProjects = 0;
  let actionRequiredProjects = 0;
  const unconfirmedProjectsList = [];

  for (const p of allProjects) {
    const key = normalizeStageKey(p.status);
    projectsByStage[key] = (projectsByStage[key] ?? 0) + 1;
    if (key !== "LIVE" || p.progress < 100) activeProjects += 1;
    if (!p.scheduleConfirmed) {
      unconfirmedProjects += 1;
      if (unconfirmedProjectsList.length < 5) {
        unconfirmedProjectsList.push({
          id: p.id,
          code: p.code,
          title: p.websiteName || p.title,
          clientName: p.user?.name || "-",
          createdAt: p.createdAt,
        });
      }
    }
    if (p.actionRequired) actionRequiredProjects += 1;
  }

  return NextResponse.json({
    db,
    stats: {
      totalRevenue: paidAgg._sum.amount ?? 0,
      totalOrders,
      pendingOrders,
      totalUsers,
      totalProducts,
      totalPricingTiers,
      openTickets,
      unreadTickets,
      newConsultations,
      activeProjects,
      unconfirmedProjects,
      actionRequiredProjects,
    },
    projectsByStage,
    recentOrders,
    pendingOrdersList,
    unconfirmedProjectsList,
    recentTickets: recentTickets.map((t) => ({
      ...t,
      isExpired: t.expiresAt ? now >= t.expiresAt : false,
    })),
  });
}
