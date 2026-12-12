import { formatMinorToDecimal } from '@/lib/money';

export type ReportRange = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface DateWindow {
  range: ReportRange;
  fromDate: Date;
  toDate: Date;
  label: string;
}

export function resolveDateWindow(params: {
  range?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): DateWindow {
  const now = params.now ?? new Date();
  const range = (
    ['today', '7d', '30d', '90d', 'custom'].includes(params.range || '')
      ? params.range
      : '30d'
  ) as ReportRange;

  const toDate = new Date(now);
  toDate.setHours(23, 59, 59, 999);

  if (range === 'custom' && params.from) {
    const fromStr = params.from.slice(0, 10);
    const toStr = (params.to || params.from).slice(0, 10);
    const parsedFrom = new Date(`${fromStr}T00:00:00`);
    const parsedTo = new Date(`${toStr}T23:59:59.999`);
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      return {
        range: 'custom',
        fromDate: parsedFrom,
        toDate: parsedTo,
        label: `${fromStr} to ${toStr}`,
      };
    }
  }

  const fromDate = new Date(now);
  fromDate.setHours(0, 0, 0, 0);

  if (range === 'today') {
    return { range: 'today', fromDate, toDate, label: 'Today' };
  }
  if (range === '7d') {
    fromDate.setDate(fromDate.getDate() - 6);
    return { range: '7d', fromDate, toDate, label: 'Last 7 days' };
  }
  if (range === '90d') {
    fromDate.setDate(fromDate.getDate() - 89);
    return { range: '90d', fromDate, toDate, label: 'Last 90 days' };
  }
  fromDate.setDate(fromDate.getDate() - 29);
  return { range: '30d', fromDate, toDate, label: 'Last 30 days' };
}

export interface ReportOrderRecord {
  id: string;
  orderReference: string;
  title: string;
  status: string;
  paymentMode: string;
  displayAmountMinor: bigint;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: bigint;
  settlementAssetCode: string;
  settlementAssetScale: number;
  createdAt: Date;
  paidAt: Date | null;
  vendorName: string;
  vendorId: string;
  providerName: string;
  studentName: string | null;
  incomingCompleted: boolean;
  receivedAmountMinor: bigint;
}

const PENDING_STATUSES = new Set([
  'CREATED',
  'AWAITING_PAYMENT',
  'PAYMENT_PENDING',
  'AUTHORIZATION_REQUIRED',
  'AUTHORIZED',
  'PROCESSING',
]);

const FAILED_STATUSES = new Set([
  'FAILED',
  'DECLINED',
  'PARTIAL',
  'NOT_CONFIRMED',
]);

export function computeOrderReportSummary(records: ReportOrderRecord[]) {
  let verifiedDisplayMinor = 0n;
  let verifiedSettlementMinor = 0n;
  let requestedDisplayMinor = 0n;
  let verifiedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let expiredCount = 0;

  for (const r of records) {
    requestedDisplayMinor += r.displayAmountMinor;
    if (r.status === 'PAID') {
      verifiedCount += 1;
      verifiedDisplayMinor += r.displayAmountMinor;
      verifiedSettlementMinor += r.settlementAmountMinor;
    } else if (PENDING_STATUSES.has(r.status)) {
      pendingCount += 1;
    } else if (FAILED_STATUSES.has(r.status)) {
      failedCount += 1;
    } else if (r.status === 'EXPIRED') {
      expiredCount += 1;
    }
  }

  return {
    totalOrders: records.length,
    verifiedCount,
    pendingCount,
    failedCount,
    expiredCount,
    verifiedDisplayMinor: verifiedDisplayMinor.toString(),
    verifiedDisplayFormatted: `${formatMinorToDecimal(verifiedDisplayMinor, 2)} ETB`,
    verifiedSettlementMinor: verifiedSettlementMinor.toString(),
    verifiedSettlementFormatted: `${formatMinorToDecimal(verifiedSettlementMinor, 2)} USD`,
    requestedDisplayMinor: requestedDisplayMinor.toString(),
    requestedDisplayFormatted: `${formatMinorToDecimal(requestedDisplayMinor, 2)} ETB`,
  };
}

export function buildTrendSeries(
  records: ReportOrderRecord[],
  bucketBy: 'day' | 'month' = 'day'
) {
  const map = new Map<string, bigint>();
  for (const r of records) {
    if (r.status !== 'PAID') continue;
    const d = r.paidAt ?? r.createdAt;
    const key =
      bucketBy === 'month'
        ? d.toISOString().slice(0, 7)
        : d.toISOString().slice(5, 10);
    map.set(key, (map.get(key) ?? 0n) + r.displayAmountMinor);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([label, minor]) => ({
      label,
      value: Number(minor) / 100,
      displayValue: `${formatMinorToDecimal(minor, 2)} ETB`,
    }));
}

export function buildCategorySeries(
  records: ReportOrderRecord[],
  groupBy: 'vendor' | 'provider'
) {
  const map = new Map<string, { minor: bigint; count: number }>();
  for (const r of records) {
    if (r.status !== 'PAID') continue;
    const key = groupBy === 'vendor' ? r.vendorName : r.providerName;
    const prev = map.get(key) ?? { minor: 0n, count: 0 };
    map.set(key, {
      minor: prev.minor + r.displayAmountMinor,
      count: prev.count + 1,
    });
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[1].minor > b[1].minor ? -1 : 1))
    .slice(0, 8)
    .map(([label, stats]) => ({
      label,
      value: Number(stats.minor) / 100,
      displayValue: `${formatMinorToDecimal(stats.minor, 2)} ETB`,
      sublabel: `${stats.count} verified`,
    }));
}

export function buildStatusDistribution(records: ReportOrderRecord[]) {
  const summary = computeOrderReportSummary(records);
  return [
    { label: 'Verified (Paid)', count: summary.verifiedCount, tone: 'verified' as const },
    { label: 'Pending', count: summary.pendingCount, tone: 'gold' as const },
    { label: 'Failed / Held', count: summary.failedCount, tone: 'clay' as const },
    { label: 'Expired', count: summary.expiredCount, tone: 'muted' as const },
  ];
}
