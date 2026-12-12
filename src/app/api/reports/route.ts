import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requirePermission } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

const statuses = [
  'CREATED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'AUTHORIZATION_REQUIRED',
  'AUTHORIZED', 'PROCESSING', 'PAID', 'PARTIAL', 'DECLINED', 'FAILED',
  'EXPIRED', 'NOT_CONFIRMED', 'REFUND_PENDING', 'REFUNDED',
] as const;

type Role = 'STUDENT' | 'VENDOR' | 'ADMIN';
type DailyRow = {
  day: Date;
  orderCount: number;
  verifiedCount: number;
  receivedMinor: bigint;
  assetCode: string | null;
  assetScale: number | null;
};

function dateParam(value: string | null, fallback: Date): Date | null {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const role = (await requirePermission(req, permissionFor(searchParams.get('scope')))).role as Role;
    const now = new Date();
    const defaultFrom = new Date(now);
    defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
    defaultFrom.setUTCHours(0, 0, 0, 0);
    const from = dateParam(searchParams.get('from'), defaultFrom);
    const to = dateParam(searchParams.get('to'), now);
    if (!from || !to || from >= to || to.getTime() - from.getTime() > 90 * 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: 'Choose a valid date range up to 90 days.' }, { status: 400 });
    }

    const allowedStatus = searchParams.get('status');
    if (allowedStatus && !(statuses as readonly string[]).includes(allowedStatus)) {
      return NextResponse.json({ error: 'Unsupported payment status.' }, { status: 400 });
    }
    const vendorId = role === 'ADMIN' ? searchParams.get('vendorId') || undefined : undefined;
    const studentId = role === 'ADMIN' ? searchParams.get('studentId') || undefined : undefined;
    const provider = searchParams.get('provider')?.trim() || undefined;
    const currency = searchParams.get('currency')?.trim().toUpperCase() || undefined;
    if (currency && !/^[A-Z0-9]{2,12}$/.test(currency)) {
      return NextResponse.json({ error: 'Currency or asset code is invalid.' }, { status: 400 });
    }

    const dateFilter = { gte: from, lt: to };
    const where: Prisma.OrderWhereInput = {
      createdAt: dateFilter,
      ...(role === 'STUDENT' ? { studentUserId: (await requirePermission(req, 'student:reports:read')).id } : {}),
      ...(role === 'VENDOR' ? { vendor: { ownerId: (await requirePermission(req, 'vendor:reports:read')).id } } : {}),
      ...(vendorId ? { vendorId } : {}),
      ...(studentId ? { studentUserId: studentId } : {}),
      ...(allowedStatus ? { status: allowedStatus as Prisma.EnumPaymentStatusFilter['equals'] } : {}),
      ...(provider ? { outgoingPayments: { some: { senderWallet: { providerName: provider } } } } : {}),
      ...(currency ? { OR: [
        { displayCurrency: currency },
        { settlementAssetCode: currency },
        { incomingPayments: { some: { assetCode: currency } } },
      ] } : {}),
    };

    const paidOrderWhere: Prisma.OrderWhereInput = { ...where, status: 'PAID' };
    const [statusCounts, receiptsByAsset, orders, providersRaw, vendorReceiptsRaw] = await Promise.all([
      prisma.order.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      prisma.incomingPayment.groupBy({
        by: ['assetCode', 'assetScale'],
        where: {
          completed: true,
          consumedByOrderId: { not: null },
          ...(currency ? { assetCode: currency } : {}),
          order: { ...where, status: 'PAID' },
        },
        _sum: { receivedAmountMinor: true },
        _count: { _all: true },
      }),
      prisma.order.findMany({
        where,
        select: {
          id: true,
          orderReference: true,
          title: true,
          status: true,
          createdAt: true,
          displayAmountMinor: true,
          displayCurrency: true,
          displayScale: true,
          paidAt: true,
          vendor: { select: { id: true, businessName: true } },
          incomingPayments: {
            where: { consumedByOrderId: { not: null } },
            select: { receivedAmountMinor: true, assetCode: true, assetScale: true, completed: true },
            take: 1,
          },
          outgoingPayments: {
            select: { senderWallet: { select: { providerName: true } } },
            take: 1,
          },
          verificationAttempts: { select: { outcome: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.outgoingPayment.groupBy({
        by: ['senderWalletId'],
        where: { order: { ...where, status: 'PAID' } },
        _count: { _all: true },
      }),
      prisma.incomingPayment.groupBy({
        by: ['vendorId', 'assetCode', 'assetScale'],
        where: { completed: true, consumedByOrderId: { not: null }, ...(currency ? { assetCode: currency } : {}), order: paidOrderWhere },
        _sum: { receivedAmountMinor: true },
        _count: { _all: true },
      }),
    ]);

    const walletIds = providersRaw.map((item) => item.senderWalletId);
    const providerWallets = walletIds.length
      ? await prisma.walletAddress.findMany({ where: { id: { in: walletIds } }, select: { id: true, providerName: true } })
      : [];
    const providerNames = new Map(providerWallets.map((wallet) => [wallet.id, wallet.providerName]));
    const providerCounts = new Map<string, number>();
    for (const item of providersRaw) {
      const name = providerNames.get(item.senderWalletId) ?? 'Unspecified provider';
      providerCounts.set(name, (providerCounts.get(name) ?? 0) + item._count._all);
    }
    const vendorIds = Array.from(new Set(vendorReceiptsRaw.map((item) => item.vendorId)));
    const vendors = vendorIds.length
      ? await prisma.vendor.findMany({ where: { id: { in: vendorIds } }, select: { id: true, businessName: true } })
      : [];
    const vendorNames = new Map(vendors.map((vendor) => [vendor.id, vendor.businessName]));

    const sqlParts: Prisma.Sql[] = [
      Prisma.sql`o."createdAt" >= ${from}`,
      Prisma.sql`o."createdAt" < ${to}`,
    ];
    if (role === 'STUDENT') {
      const user = await requirePermission(req, 'student:reports:read');
      sqlParts.push(Prisma.sql`o."studentUserId" = ${user.id}`);
    } else if (role === 'VENDOR') {
      const user = await requirePermission(req, 'vendor:reports:read');
      sqlParts.push(Prisma.sql`o."vendorId" IN (SELECT v."id" FROM "Vendor" v WHERE v."ownerId" = ${user.id})`);
    }
    if (vendorId) sqlParts.push(Prisma.sql`o."vendorId" = ${vendorId}`);
    if (studentId) sqlParts.push(Prisma.sql`o."studentUserId" = ${studentId}`);
    if (allowedStatus) sqlParts.push(Prisma.sql`o."status"::text = ${allowedStatus}`);
    if (provider) sqlParts.push(Prisma.sql`EXISTS (SELECT 1 FROM "OutgoingPayment" op JOIN "WalletAddress" wa ON wa."id" = op."senderWalletId" WHERE op."orderId" = o."id" AND wa."providerName" = ${provider})`);
    if (currency) sqlParts.push(Prisma.sql`(o."displayCurrency" = ${currency} OR o."settlementAssetCode" = ${currency} OR EXISTS (SELECT 1 FROM "IncomingPayment" ci WHERE ci."orderId" = o."id" AND ci."assetCode" = ${currency}))`);
    const trend = await prisma.$queryRaw<DailyRow[]>(Prisma.sql`
      SELECT date_trunc('day', o."createdAt") AS day,
        COUNT(*)::int AS "orderCount",
        COUNT(*) FILTER (WHERE o."status" = 'PAID')::int AS "verifiedCount",
        COALESCE(SUM(i."receivedAmountMinor"), 0)::bigint AS "receivedMinor",
        i."assetCode" AS "assetCode",
        i."assetScale" AS "assetScale"
      FROM "Order" o
      LEFT JOIN "IncomingPayment" i ON i."consumedByOrderId" = o."id" AND i."completed" = true
      WHERE ${Prisma.join(sqlParts, ' AND ')}
      GROUP BY date_trunc('day', o."createdAt"), i."assetCode", i."assetScale"
      ORDER BY day ASC`);

    const byStatus = Object.fromEntries(statusCounts.map((entry) => [entry.status, entry._count._all]));
    const pendingStatuses = ['CREATED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PROCESSING', 'NOT_CONFIRMED'];
    const failedStatuses = ['FAILED', 'DECLINED', 'PARTIAL'];
    const summary = {
      totalOrders: statusCounts.reduce((sum, item) => sum + item._count._all, 0),
      verifiedOrders: byStatus.PAID ?? 0,
      pendingOrders: pendingStatuses.reduce((sum, key) => sum + (byStatus[key] ?? 0), 0),
      failedOrders: failedStatuses.reduce((sum, key) => sum + (byStatus[key] ?? 0), 0),
      expiredOrders: byStatus.EXPIRED ?? 0,
    };

    const report: Record<string, unknown> = {
      role,
      range: { from: from.toISOString(), to: to.toISOString(), timezone: 'UTC' },
      summary,
      statusCounts: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      verifiedReceipts: receiptsByAsset.map((entry) => ({
        assetCode: entry.assetCode,
        assetScale: entry.assetScale,
        receivedMinor: entry._sum.receivedAmountMinor ?? 0n,
        count: entry._count._all,
      })),
      timeline: trend.map((item) => ({
        day: item.day.toISOString().slice(0, 10),
        orderCount: item.orderCount,
        verifiedCount: item.verifiedCount,
        receivedMinor: item.receivedMinor,
        assetCode: item.assetCode,
        assetScale: item.assetScale,
      })),
      providerUsage: Array.from(providerCounts, ([name, count]) => ({ name, count })),
      vendorSpending: vendorReceiptsRaw.map((entry) => ({
        vendorId: entry.vendorId,
        vendorName: vendorNames.get(entry.vendorId) ?? 'Vendor',
        assetCode: entry.assetCode,
        assetScale: entry.assetScale,
        receivedMinor: entry._sum.receivedAmountMinor ?? 0n,
        count: entry._count._all,
      })),
      records: orders.map((order) => ({
        id: order.id,
        reference: order.orderReference,
        title: order.title,
        status: order.status,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        requestedMinor: order.displayAmountMinor,
        requestedCurrency: order.displayCurrency,
        requestedScale: order.displayScale,
        vendorName: order.vendor.businessName,
        vendorId: order.vendor.id,
        receivedMinor: order.incomingPayments[0]?.receivedAmountMinor ?? null,
        receivedCurrency: order.incomingPayments[0]?.assetCode ?? null,
        receivedScale: order.incomingPayments[0]?.assetScale ?? null,
        providerName: order.outgoingPayments[0]?.senderWallet.providerName ?? null,
        verificationOutcome: order.verificationAttempts[0]?.outcome ?? null,
      })),
      recordsLimit: 100,
    };

    if (role === 'ADMIN') {
      const [userGrowth, userTimeline, verificationPerformance, webhooks, auditActivity] = await Promise.all([
        prisma.user.groupBy({ by: ['role'], where: { createdAt: dateFilter }, _count: { _all: true } }),
        prisma.$queryRaw<Array<{ day: Date; role: string; count: number }>>(Prisma.sql`
          SELECT date_trunc('day', u."createdAt") AS day, u."role"::text AS role, COUNT(*)::int AS count
          FROM "User" u WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to}
          GROUP BY date_trunc('day', u."createdAt"), u."role" ORDER BY day ASC`),
        prisma.verificationAttempt.groupBy({ by: ['outcome'], where: { createdAt: dateFilter, ...(vendorId ? { vendorId } : {}) }, _count: { _all: true } }),
        prisma.webhookEvent.findMany({ where: { receivedAt: dateFilter }, orderBy: { receivedAt: 'desc' }, take: 50, select: { id: true, externalEventId: true, eventType: true, signatureValid: true, processed: true, processingError: true, receivedAt: true, attempts: true } }),
        prisma.auditLog.findMany({ where: { createdAt: dateFilter }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, action: true, entityType: true, entityId: true, createdAt: true, actorUser: { select: { email: true, role: true } } } }),
      ]);
      report.admin = {
        usersByRole: userGrowth.map((item) => ({ role: item.role, count: item._count._all })),
        userTimeline: userTimeline.map((item) => ({ day: item.day.toISOString().slice(0, 10), role: item.role, count: item.count })),
        verificationPerformance: verificationPerformance.map((item) => ({ outcome: item.outcome, count: item._count._all })),
        webhooks,
        auditActivity,
      };
    }

    return NextResponse.json(serializeBigInt(report));
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Report could not be loaded.' }, { status });
  }
}

function permissionFor(scope: string | null): 'student:reports:read' | 'vendor:reports:read' | 'admin:reports:read' {
  if (scope === 'student') return 'student:reports:read';
  if (scope === 'vendor') return 'vendor:reports:read';
  return 'admin:reports:read';
}
