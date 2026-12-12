import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import {
  buildCategorySeries,
  buildStatusDistribution,
  buildTrendSeries,
  computeOrderReportSummary,
  resolveDateWindow,
  type ReportOrderRecord,
} from '@/lib/reports';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, ['ADMIN']);
    const { searchParams } = new URL(req.url);
    const window = resolveDateWindow({
      range: searchParams.get('range'),
      from: searchParams.get('from'),
      to: searchParams.get('to'),
    });

    const statusFilter = searchParams.get('status') || '';
    const vendorFilter = searchParams.get('vendorId') || '';
    const providerFilter = searchParams.get('provider') || '';
    const q = searchParams.get('q')?.trim().toLowerCase() || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(50, Math.max(5, Number(searchParams.get('pageSize') || 15)));

    const [rawOrders, allVendors, userCount, studentCount, vendorCount, verifAttempts, webhookCount, auditCount] =
      await Promise.all([
        prisma.order.findMany({
          where: {
            createdAt: { gte: window.fromDate, lte: window.toDate },
            ...(statusFilter ? { status: statusFilter as never } : {}),
            ...(vendorFilter ? { vendorId: vendorFilter } : {}),
          },
          include: {
            vendor: {
              select: {
                id: true,
                businessName: true,
                wallets: {
                  where: { isPrimary: true },
                  select: { walletAddress: { select: { providerName: true } } },
                },
              },
            },
            studentUser: { select: { fullName: true } },
            quotes: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { senderWallet: { select: { providerName: true } } },
            },
            incomingPayments: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { completed: true, receivedAmountMinor: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.vendor.findMany({
          select: { id: true, businessName: true },
          orderBy: { businessName: 'asc' },
        }),
        prisma.user.count(),
        prisma.user.count({ where: { role: 'STUDENT' } }),
        prisma.vendor.count(),
        prisma.verificationAttempt.findMany({
          where: { createdAt: { gte: window.fromDate, lte: window.toDate } },
          select: { outcome: true },
        }),
        prisma.webhookEvent.count({
          where: { receivedAt: { gte: window.fromDate, lte: window.toDate } },
        }),
        prisma.auditLog.count({
          where: { createdAt: { gte: window.fromDate, lte: window.toDate } },
        }),
      ]);

    const mapped: ReportOrderRecord[] = rawOrders.map((o) => {
      const providerName =
        o.quotes[0]?.senderWallet.providerName ||
        o.vendor.wallets[0]?.walletAddress.providerName ||
        (o.paymentMode === 'SIMULATION' ? 'Simulation Adapter' : 'Open Payments');
      return {
        id: o.id,
        orderReference: o.orderReference,
        title: o.title,
        status: o.status,
        paymentMode: o.paymentMode,
        displayAmountMinor: o.displayAmountMinor,
        displayCurrency: o.displayCurrency,
        displayScale: o.displayScale,
        settlementAmountMinor: o.settlementAmountMinor,
        settlementAssetCode: o.settlementAssetCode,
        settlementAssetScale: o.settlementAssetScale,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        vendorName: o.vendor.businessName,
        vendorId: o.vendor.id,
        providerName,
        studentName: o.studentUser?.fullName ?? null,
        incomingCompleted: o.incomingPayments[0]?.completed ?? false,
        receivedAmountMinor: o.incomingPayments[0]?.receivedAmountMinor ?? 0n,
      };
    });

    const allProviders = Array.from(new Set(mapped.map((m) => m.providerName))).sort();

    const filtered = mapped.filter((m) => {
      if (providerFilter && m.providerName !== providerFilter) return false;
      if (q) {
        return (
          m.orderReference.toLowerCase().includes(q) ||
          m.title.toLowerCase().includes(q) ||
          m.vendorName.toLowerCase().includes(q) ||
          (m.studentName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    const summary = computeOrderReportSummary(filtered);
    const totalRows = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
    const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

    const passedVerifs = verifAttempts.filter((a) => a.outcome === 'CONFIRMED').length;
    const failedVerifs = verifAttempts.length - passedVerifs;

    return NextResponse.json(
      serializeBigInt({
        periodLabel: window.label,
        summary,
        charts: {
          trend: buildTrendSeries(filtered, 'day'),
          monthly: buildTrendSeries(filtered, 'month'),
          comparison: buildCategorySeries(filtered, 'vendor'),
          statusDistribution: buildStatusDistribution(filtered),
          providerDistribution: [],
        },
        extraMetrics: [
          { label: 'Total users', value: userCount, subtext: `${studentCount} students · ${vendorCount} vendors` },
          { label: 'Verification attempts', value: verifAttempts.length, subtext: `${passedVerifs} passed · ${failedVerifs} rejected/held` },
          { label: 'Webhook events', value: webhookCount, subtext: 'Received in selected window' },
          { label: 'Audit log entries', value: auditCount, subtext: 'Recorded in selected window' },
        ],
        filters: {
          vendors: allVendors.map((v) => ({ id: v.id, name: v.businessName })),
          providers: allProviders,
        },
        rows: pagedRows.map((r) => ({
          id: r.id,
          orderReference: r.orderReference,
          title: r.title,
          vendorName: r.vendorName,
          studentName: r.studentName,
          providerName: r.providerName,
          displayAmountMinor: r.displayAmountMinor.toString(),
          displayCurrency: r.displayCurrency,
          displayScale: r.displayScale,
          settlementAmountMinor: r.settlementAmountMinor.toString(),
          settlementAssetCode: r.settlementAssetCode,
          settlementAssetScale: r.settlementAssetScale,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          paidAt: r.paidAt?.toISOString() ?? null,
        })),
        pagination: { page, pageSize, totalRows, totalPages },
      })
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to build admin reports' },
      { status }
    );
  }
}
