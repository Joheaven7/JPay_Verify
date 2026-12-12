'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CheckCircle2,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  RefreshCw,
  ShieldAlert,
  Store,
  TrendingUp,
  Users,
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

interface AdminOverviewData {
  users: Array<{ id: string; role: string; isActive: boolean }>;
  vendors: Array<{ id: string; businessName: string; status: string }>;
  orders: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
    paidAt: string | null;
    createdAt: string;
    vendor: { businessName: string };
  }>;
  auditLogs: Array<{ id: string; action: string; entityId: string; createdAt: string }>;
  suspiciousActivity: {
    failedVerifications: Array<{
      id: string;
      outcome: string;
      order: { orderReference: string };
      vendor: { businessName: string };
    }>;
    securityAlerts: Array<{ id: string; action: string; entityId: string; createdAt: string }>;
  };
  health: { activeMode: string };
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/dashboard');
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Admin permission required.');
        return;
      }
      setData(json);
      setError(null);
    } catch {
      setError('Network error loading admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = useMemo(() => {
    if (!data) {
      return {
        paidEtbMinor: '0',
        paidCount: 0,
        pendingCount: 0,
        failedCount: 0,
        activeStudents: 0,
        pendingVendors: 0,
      };
    }
    let paidEtb = 0n;
    let paidCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        ['CREATED', 'AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PAYMENT_PENDING', 'PROCESSING'].includes(
          o.status
        )
      ) {
        pendingCount += 1;
      } else {
        failedCount += 1;
      }
    }
    const activeStudents = data.users.filter((u) => u.role === 'STUDENT' && u.isActive).length;
    const pendingVendors = data.vendors.filter((v) => v.status === 'PENDING').length;
    return {
      paidEtbMinor: paidEtb.toString(),
      paidCount,
      pendingCount,
      failedCount,
      activeStudents,
      pendingVendors,
    };
  }, [data]);

  const volumeSeries = useMemo(() => {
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
        icon={<LayoutDashboard className="h-6 w-6" />}
        title="Admin access required"
        description={error || 'Sign in with an Admin account.'}
        action={
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            Sign in
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        description="Central oversight across users, campus vendors, verification checks, and platform health"
        badges={<StatusBadge status={data.health.activeMode} />}
        actions={
          <>
            <Link
              href="/admin/reports"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white"
            >
              <BarChart3 className="h-4 w-4" />
              Platform Reports
            </Link>
            <Link
              href="/demo"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] px-4 text-xs font-bold hover:bg-[var(--bg-subtle)]"
            >
              <FlaskConical className="h-4 w-4" />
              Demo Lab
            </Link>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </>
        }
      />

      {/* Primary KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total users"
          value={data.users.length}
          subtext={`${metrics.activeStudents} active students`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Registered vendors"
          value={data.vendors.length}
          subtext={`${metrics.pendingVendors} awaiting approval`}
          tone={metrics.pendingVendors > 0 ? 'warning' : 'default'}
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Verified volume (PAID)"
          value={formatMinorString(metrics.paidEtbMinor, 'ETB', 2)}
          subtext={`${metrics.paidCount} verified orders · ${metrics.pendingCount} pending`}
          tone="success"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Failed / security alerts"
          value={metrics.failedCount + data.suspiciousActivity.securityAlerts.length}
          subtext={`${data.suspiciousActivity.securityAlerts.length} blocked overrides`}
          tone="danger"
          icon={<ShieldAlert className="h-5 w-5" />}
        />
      </section>

      {/* Chart + Quick Directory */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Verified platform payment volume</CardTitle>
                <CardDescription>Daily confirmed ETB volume across all approved vendors</CardDescription>
              </div>
              <Link href="/admin/reports" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                Analytics →
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <LineChart data={volumeSeries} emptyTitle="No verified volume yet" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Administration modules</CardTitle>
            <CardDescription>Dedicated operational pages</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs font-bold">
            {[
              ['/admin/vendors', `Vendor approvals (${metrics.pendingVendors} pending)`, Store],
              ['/admin/verifications', 'Verification monitoring', CheckCircle2],
              ['/admin/students', `Student directory (${metrics.activeStudents})`, GraduationCap],
              ['/admin/audit-logs', 'Immutable audit log', ShieldAlert],
            ].map(([href, label, IconComp]) => {
              const Icon = IconComp as React.ComponentType<{ className?: string }>;
              return (
                <Link
                  key={String(href)}
                  href={String(href)}
                  className="flex min-h-11 items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 hover:border-[var(--verified)]"
                >
                  <span>{String(label)}</span>
                  <Icon className="h-4 w-4 text-[var(--verified-text)]" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* Recent Activity & Security Events */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent orders</CardTitle>
              <Link href="/admin/orders" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                All orders →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {data.orders.slice(0, 6).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                <div className="min-w-0">
                  <p className="font-mono font-bold">{o.orderReference}</p>
                  <p className="truncate text-[var(--text-muted)]">
                    {o.vendor.businessName} · {o.title}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold">
                    {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                  </span>
                  <StatusBadge status={o.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent security &amp; audit events</CardTitle>
              <Link href="/admin/audit-logs" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                Audit logs →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {data.auditLogs.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                <div className="min-w-0">
                  <p className="font-mono font-bold truncate">{a.action}</p>
                  <p className="truncate text-[var(--text-muted)]">{a.entityId}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                  {new Date(a.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
