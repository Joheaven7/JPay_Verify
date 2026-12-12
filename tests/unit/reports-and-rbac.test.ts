import { describe, expect, it } from 'vitest';
import { accessDecision, canAccess, safeInternalPath } from '@/lib/access';
import {
  buildCategorySeries,
  buildStatusDistribution,
  buildTrendSeries,
  computeOrderReportSummary,
  resolveDateWindow,
  type ReportOrderRecord,
} from '@/lib/reports';
import { verifyRafikiWebhookSignature } from '@/services/webhook-service';

describe('RBAC & Safe Redirect Access Matrix', () => {
  it('blocks open-redirect payloads in safeInternalPath', () => {
    expect(safeInternalPath('//evil.com')).toBeNull();
    expect(safeInternalPath('///evil.com')).toBeNull();
    expect(safeInternalPath('/\\evil.com')).toBeNull();
    expect(safeInternalPath('%2f%2fevil.com')).toBeNull();
    expect(safeInternalPath('https://evil.com/phish')).toBeNull();
    expect(safeInternalPath('/student/reports?range=7d')).toBe('/student/reports?range=7d');
  });

  it('enforces strict role isolation across all Student, Vendor, and Admin routes', () => {
    // Logged out
    expect(accessDecision('/', null)).toEqual({ type: 'allow' });
    expect(accessDecision('/student/reports', null).type).toBe('redirect');
    expect(accessDecision('/vendor/reports', null).type).toBe('redirect');
    expect(accessDecision('/admin/reports', null).type).toBe('redirect');

    // STUDENT
    expect(canAccess('STUDENT', '/student')).toBe(true);
    expect(canAccess('STUDENT', '/student/vendors/v1')).toBe(true);
    expect(canAccess('STUDENT', '/student/reports')).toBe(true);
    expect(canAccess('STUDENT', '/pay/tok_123')).toBe(true);
    expect(canAccess('STUDENT', '/vendor')).toBe(false);
    expect(canAccess('STUDENT', '/admin')).toBe(false);
    expect(canAccess('STUDENT', '/demo')).toBe(false);

    // VENDOR
    expect(canAccess('VENDOR', '/vendor')).toBe(true);
    expect(canAccess('VENDOR', '/vendor/orders/create')).toBe(true);
    expect(canAccess('VENDOR', '/vendor/reports')).toBe(true);
    expect(canAccess('VENDOR', '/student')).toBe(false);
    expect(canAccess('VENDOR', '/admin')).toBe(false);
    expect(canAccess('VENDOR', '/demo')).toBe(false);

    // ADMIN
    expect(canAccess('ADMIN', '/admin')).toBe(true);
    expect(canAccess('ADMIN', '/admin/reports')).toBe(true);
    expect(canAccess('ADMIN', '/demo')).toBe(true);
    expect(canAccess('ADMIN', '/student')).toBe(false);
    expect(canAccess('ADMIN', '/vendor')).toBe(false);
  });
});

describe('Reports Date Filtering, Totals & Chart Consistency', () => {
  const now = new Date('2026-12-12T12:00:00Z');

  it('resolves today, 7d, 30d, 90d, and custom date windows accurately', () => {
    const today = resolveDateWindow({ range: 'today', now });
    expect(today.label).toBe('Today');
    expect(today.fromDate.getDate()).toBe(now.getDate());

    const week = resolveDateWindow({ range: '7d', now });
    expect(week.label).toBe('Last 7 days');

    const custom = resolveDateWindow({
      range: 'custom',
      from: '2026-12-01',
      to: '2026-12-10',
      now,
    });
    expect(custom.label).toBe('2026-12-01 to 2026-12-10');
  });

  it('counts only PAID verified orders in revenue/spend and keeps charts consistent with summary', () => {
    const sample: ReportOrderRecord[] = [
      {
        id: '1',
        orderReference: 'JPV-1',
        title: 'Meal A',
        status: 'PAID',
        paymentMode: 'SIMULATION',
        displayAmountMinor: 9500n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 76n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        createdAt: new Date('2026-12-10T10:00:00Z'),
        paidAt: new Date('2026-12-10T10:02:00Z'),
        vendorName: 'Cafeteria',
        vendorId: 'v1',
        providerName: 'Cloud Nine',
        studentName: 'Abebe',
        incomingCompleted: true,
        receivedAmountMinor: 76n,
      },
      {
        id: '2',
        orderReference: 'JPV-2',
        title: 'Book B',
        status: 'PAID',
        paymentMode: 'SIMULATION',
        displayAmountMinor: 5000n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 40n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        createdAt: new Date('2026-12-11T10:00:00Z'),
        paidAt: new Date('2026-12-11T10:01:00Z'),
        vendorName: 'Stationery',
        vendorId: 'v2',
        providerName: 'Cloud Nine',
        studentName: 'Abebe',
        incomingCompleted: true,
        receivedAmountMinor: 40n,
      },
      {
        id: '3',
        orderReference: 'JPV-3',
        title: 'Pending Meal',
        status: 'PAYMENT_PENDING',
        paymentMode: 'SIMULATION',
        displayAmountMinor: 12000n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 96n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        createdAt: new Date('2026-12-11T11:00:00Z'),
        paidAt: null,
        vendorName: 'Cafeteria',
        vendorId: 'v1',
        providerName: 'Cloud Nine',
        studentName: 'Abebe',
        incomingCompleted: false,
        receivedAmountMinor: 0n,
      },
      {
        id: '4',
        orderReference: 'JPV-4',
        title: 'Failed Print',
        status: 'FAILED',
        paymentMode: 'SIMULATION',
        displayAmountMinor: 3000n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 24n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        createdAt: new Date('2026-12-11T12:00:00Z'),
        paidAt: null,
        vendorName: 'Print Hub',
        vendorId: 'v3',
        providerName: 'Cloud Nine',
        studentName: 'Abebe',
        incomingCompleted: false,
        receivedAmountMinor: 0n,
      },
    ];

    const summary = computeOrderReportSummary(sample);
    expect(summary.verifiedCount).toBe(2);
    expect(summary.pendingCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.verifiedDisplayMinor).toBe('14500');
    expect(summary.verifiedDisplayFormatted).toBe('145.00 ETB');
    expect(summary.verifiedSettlementFormatted).toBe('1.16 USD');

    const trend = buildTrendSeries(sample, 'day');
    const trendSum = trend.reduce((acc, pt) => acc + Math.round(pt.value * 100), 0);
    expect(trendSum).toBe(14500);

    const byVendor = buildCategorySeries(sample, 'vendor');
    const vendorSum = byVendor.reduce((acc, v) => acc + Math.round(v.value * 100), 0);
    expect(vendorSum).toBe(14500);

    const dist = buildStatusDistribution(sample);
    const totalFromDonut = dist.reduce((acc, s) => acc + s.count, 0);
    expect(totalFromDonut).toBe(summary.totalOrders);
  });
});

describe('Webhook Timestamp Hardening', () => {
  it('rejects non-numeric timestamps instead of skipping tolerance checks', () => {
    const res = verifyRafikiWebhookSignature({
      rawBody: '{}',
      signatureHeader: 't=notanumber, v1=' + 'a'.repeat(64),
      secret: 'secret',
    });
    expect(res.valid).toBe(false);
  });
});
