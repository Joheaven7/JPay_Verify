'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  MonitorSmartphone,
  PlusCircle,
  QrCode,
  RefreshCw,
  Store,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { LineChart } from '@/components/charts/svg-charts';
import { formatMinorToDecimal } from '@/lib/money';
import { formatMinorString } from '@/lib/utils';

interface VendorOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

interface VendorOverviewData {
  vendor: {
    id: string;
    businessName: string;
    category: string;
    campusLocation: string;
    status: string;
  };
  orders: VendorOrder[];
  activePaymentMode: string;
  metrics: {
    totalOrders: number;
    paidCount: number;
    pendingCount: number;
    alertCount: number;
    verifiedEtbMinor: string;
    verifiedSettlementMinor: string;
    settlementAssetCode: string;
  };
}

export default function VendorOverviewPage() {
  const [data, setData] = useState<VendorOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/vendor/dashboard');
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Vendor access required.');
        return;
      }
      setData(json);
      setError(null);
    } catch {
      setError('Failed to load vendor overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const trendData = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, bigint>();
    for (const o of data.orders) {
      if (o.status !== 'PAID') continue;
      const key = (o.paidAt || o.createdAt).slice(5, 10);
      map.set(key, (map.get(key) ?? 0n) + BigInt(o.displayAmountMinor || 0));
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([label, minor]) => ({
        label,
        value: Number(minor) / 100,
        displayValue: `${formatMinorToDecimal(minor, 2)} ETB`,
      }));
  }, [data]);

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" />}
        title="Vendor console access required"
        description={error || 'Sign in with a Vendor account.'}
        action={
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            Sign in
          </Link>
        }
      />
    );
  }

  const paidOrders = data.orders.filter((o) => o.status === 'PAID');

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.vendor.businessName}
        description={`${data.vendor.category} · ${data.vendor.campusLocation}`}
        badges={
          <>
            <StatusBadge status={data.vendor.status} />
            <StatusBadge status={data.activePaymentMode} />
          </>
        }
        actions={
          <>
            <Link
              href="/vendor/orders/create"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
            >
              <PlusCircle className="h-4 w-4" />
              Create Order
            </Link>
            <Link
              href="/vendor/counter"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-4 text-xs font-bold text-[var(--on-ink)] dark:bg-[var(--bg-raised)]"
            >
              <MonitorSmartphone className="h-4 w-4" />
              Counter Mode
            </Link>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </>
        }
      />

      {/* Verified-Only KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verified revenue (PAID only)"
          value={formatMinorString(data.metrics.verifiedEtbMinor, 'ETB', 2)}
          subtext={`Settlement: ${formatMinorString(
            data.metrics.verifiedSettlementMinor,
            data.metrics.settlementAssetCode,
            2
          )}`}
          tone="success"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Verified orders"
          value={data.metrics.paidCount}
          subtext={`Out of ${data.metrics.totalOrders} total orders`}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="Pending payments"
          value={data.metrics.pendingCount}
          subtext="Excluded from confirmed revenue"
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Failed / unconfirmed"
          value={data.metrics.alertCount}
          subtext="Do not hand over items"
          tone={data.metrics.alertCount > 0 ? 'danger' : 'default'}
          icon={<AlertCircle className="h-5 w-5" />}
        />
      </section>

      {/* Activity Chart & Quick Links */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Verified payment activity</CardTitle>
                <CardDescription>Daily confirmed revenue from completed incoming payments</CardDescription>
              </div>
              <Link href="/vendor/reports" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--verified-text)] hover:underline">
                <BarChart3 className="h-3.5 w-3.5" />
                Full reports →
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <LineChart data={trendData} emptyTitle="No verified revenue trend yet" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Jump straight to a counter workflow</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs font-bold">
            <Link href="/vendor/orders/create" className="flex min-h-11 items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 hover:border-[var(--verified)]">
              <span>Create order &amp; QR</span>
              <PlusCircle className="h-4 w-4 text-[var(--verified-text)]" />
            </Link>
            <Link href="/vendor/qr" className="flex min-h-11 items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 hover:border-[var(--verified)]">
              <span>QR management</span>
              <QrCode className="h-4 w-4 text-[var(--verified-text)]" />
            </Link>
            <Link href="/vendor/payments" className="flex min-h-11 items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 hover:border-[var(--verified)]">
              <span>Monitor incoming payments</span>
              <Clock className="h-4 w-4 text-[var(--amber-text)]" />
            </Link>
            <Link href="/vendor/transactions" className="flex min-h-11 items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 hover:border-[var(--verified)]">
              <span>Verified transactions</span>
              <CheckCircle2 className="h-4 w-4 text-[var(--verified-text)]" />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Recent Orders + Recent Verified Transactions */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent orders</CardTitle>
              <Link href="/vendor/orders" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                All orders →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {data.orders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No orders yet"
                  description="Create your first campus order to generate a QR code."
                  action={
                    <Link href="/vendor/orders/create" className="inline-flex min-h-10 items-center rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white">
                      Create order
                    </Link>
                  }
                />
              </div>
            ) : (
              data.orders.slice(0, 5).map((o) => (
                <Link
                  key={o.id}
                  href={`/vendor/orders/${o.id}`}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[var(--bg-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold">{o.orderReference}</p>
                    <p className="truncate text-[var(--text-muted)]">{o.title}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono font-bold">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </span>
                    <StatusBadge status={o.status} />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent verified transactions</CardTitle>
              <Link href="/vendor/transactions" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                All transactions →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {paidOrders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No verified transactions yet"
                  description="Only orders confirmed by your vendor wallet appear here."
                />
              </div>
            ) : (
              paidOrders.slice(0, 5).map((o) => (
                <Link
                  key={o.id}
                  href={`/vendor/orders/${o.id}`}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[var(--bg-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold">{o.orderReference}</p>
                    <p className="truncate text-[var(--text-muted)]">
                      {o.paidAt ? new Date(o.paidAt).toLocaleString() : o.title}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-[var(--verified-text)]">
                    {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
