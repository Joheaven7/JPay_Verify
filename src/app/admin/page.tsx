'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Eye,
  LayoutDashboard,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Store,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';
import { resolveAdminTab } from '@/lib/admin-tabs';

interface AdminDashboardData {
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }>;
  vendors: Array<{
    id: string;
    businessName: string;
    category: string;
    campusLocation: string;
    status: string;
    owner: { email: string; fullName: string };
    _count: { orders: number };
  }>;
  orders: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
    paymentMode: string;
    createdAt: string;
    vendor: { businessName: string };
    studentUser: { fullName: string } | null;
  }>;
  verificationLogs: Array<{
    id: string;
    orderId: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
    order: { orderReference: string };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    previousState: string | null;
    newState: string | null;
    createdAt: string;
    actorUser: { email: string; role: string } | null;
  }>;
  webhookEvents: Array<{
    id: string;
    externalEventId: string;
    eventType: string;
    signatureValid: boolean;
    processed: boolean;
    receivedAt: string;
  }>;
  suspiciousActivity: {
    failedVerifications: Array<{
      id: string;
      orderId: string;
      outcome: string;
      order: { orderReference: string };
      vendor: { businessName: string };
      createdAt: string;
    }>;
    securityAlerts: Array<{
      id: string;
      action: string;
      entityId: string;
      createdAt: string;
    }>;
  };
  health: {
    activeMode: string;
    simulation: { reachable: boolean; details: string };
    realTestIntegration: { reachable: boolean; details: string };
  };
}

interface ProviderRegistryItem {
  id: string;
  name: string;
  integrationClass: string;
  operationalStatus: string;
  capabilities: Record<string, 'implemented' | 'unsupported'>;
}

interface DisputeOrderDetail {
  id: string;
  orderReference: string;
  title: string;
  status: string;
  paymentMode: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  paidAt: string | null;
  createdAt: string;
  vendor: {
    businessName: string;
    campusLocation: string;
    wallets: Array<{ walletAddress: { paymentPointer: string } }>;
  };
  studentUser: { fullName: string; email: string } | null;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    incomingAmountMinor: string;
    receivedAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
  }>;
  outgoingPayments: Array<{
    openPaymentsResourceId: string;
    status: string;
    debitAmountMinor: string;
    debitAssetCode: string;
    debitAssetScale: number;
  }>;
  verificationAttempts: Array<{
    id: string;
    outcome: string;
    observedAmountMinor: string;
    expectedAmountMinor: string;
    vendorMatched: boolean;
    resourceMatched: boolean;
    notPreviouslyConsumed: boolean;
    notExpired: boolean;
    incomingCompleted: boolean;
    createdAt: string;
  }>;
  verificationLogs: Array<{
    id: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
  }>;
}

export default function AdminPortalPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderRegistryItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');
  const requestedTab = searchParams.get('tab');
  const resolvedTab = resolveAdminTab(requestedTab);
  const activeTab = resolvedTab.tab;

  useEffect(() => {
    if (resolvedTab.redirectTo) router.replace(resolvedTab.redirectTo, { scroll: false });
  }, [resolvedTab.redirectTo, router]);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeLoading, setDisputeLoading] = useState(false);
  const [disputeOrder, setDisputeOrder] = useState<DisputeOrderDetail | null>(null);

  const loadAdmin = useCallback(async () => {
    const qs = new URLSearchParams();
    if (searchQuery) qs.set('q', searchQuery);
    if (statusFilter) qs.set('status', statusFilter);

    const res = await fetch(`/api/admin/dashboard?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Admin access required. Sign in with an Admin account.');
      setLoading(false);
      return;
    }
    setData(json);
    setError(null);
    setLoading(false);
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    fetch('/api/admin/providers')
      .then((res) => res.ok ? res.json() : null)
      .then((json) => json?.providers && setProviders(json.providers))
      .catch(() => {});
  }, []);

  const analytics = useMemo(() => {
    if (!data) {
      return {
        paidEtbMinor: '0',
        paidCount: 0,
        pendingCount: 0,
        failedCount: 0,
        otherCount: 0,
        pendingVendors: 0,
        total: 0,
      };
    }
    let paidEtb = 0n;
    let paidCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let otherCount = 0;

    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PAYMENT_PENDING', 'PROCESSING', 'CREATED'].includes(
          o.status
        )
      ) {
        pendingCount += 1;
      } else if (['FAILED', 'DECLINED', 'PARTIAL', 'NOT_CONFIRMED'].includes(o.status)) {
        failedCount += 1;
      } else {
        otherCount += 1;
      }
    }
    const pendingVendors = data.vendors.filter((v) => v.status === 'PENDING').length;

    return {
      paidEtbMinor: paidEtb.toString(),
      paidCount,
      pendingCount,
      failedCount,
      otherCount,
      pendingVendors,
      total: data.orders.length,
    };
  }, [data]);

  const filteredAuditLogs = useMemo(() => {
    if (!data) return [];
    return data.auditLogs.filter((a) => {
      if (auditActionFilter === 'ALERTS') {
        const isAlert =
          a.action.includes('BLOCKED') ||
          a.action.includes('FAILED') ||
          a.action.includes('REJECTED');
        if (!isAlert) return false;
      } else if (auditActionFilter === 'AUTH') {
        if (!a.action.includes('LOGIN') && !a.action.includes('USER_')) return false;
      } else if (auditActionFilter === 'VENDOR') {
        if (!a.action.includes('VENDOR')) return false;
      }

      if (auditSearch.trim()) {
        const q = auditSearch.toLowerCase();
        return (
          a.action.toLowerCase().includes(q) ||
          a.entityId.toLowerCase().includes(q) ||
          a.entityType.toLowerCase().includes(q) ||
          (a.actorUser?.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, auditActionFilter, auditSearch]);

  async function openDisputeView(orderId: string) {
    setDisputeOpen(true);
    setDisputeLoading(true);
    setDisputeOrder(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not load order evidence.',
          actionHint: 'Refresh the dashboard and try again.',
        });
        setDisputeOpen(false);
        return;
      }
      setDisputeOrder(json.order);
    } catch {
      pushToast({
        tone: 'error',
        title: 'Network error loading order evidence.',
        actionHint: 'Check your connection and retry.',
      });
      setDisputeOpen(false);
    } finally {
      setDisputeLoading(false);
    }
  }

  async function handleVendorStatus(vendorId: string, status: 'APPROVED' | 'SUSPENDED') {
    const res = await fetch(`/api/admin/vendors/${vendorId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: json.error || 'Could not update vendor status.',
        actionHint: 'Check admin permissions and retry.',
      });
    } else {
      pushToast({
        tone: status === 'APPROVED' ? 'success' : 'warning',
        title: `Vendor marked ${status}.`,
        actionHint: status === 'APPROVED' ? 'They can now create counter orders.' : 'Order creation is paused for this vendor.',
      });
    }
    await loadAdmin();
  }

  async function handleToggleMode(mode: 'SIMULATION' | 'REAL_TEST_INTEGRATION') {
    const res = await fetch('/api/admin/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activePaymentMode: mode }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: json.error || 'Could not switch payment mode.',
        actionHint: 'Ensure the test-network Rafiki service is reachable first.',
      });
    } else {
      pushToast({
        tone: 'success',
        title: `Payment mode switched to ${mode}.`,
        actionHint: 'New orders will use this adapter.',
      });
    }
    await loadAdmin();
  }

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          icon={<LayoutDashboard className="h-6 w-6" />}
          title="Admin access required"
          description={error || 'Sign in with an Admin account to view campus oversight.'}
          action={
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  const pct = (count: number) =>
    analytics.total > 0 ? Math.round((count / analytics.total) * 100) : 0;
  const pendingVendorQueue = data.vendors.filter((v) => v.status === 'PENDING');

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Admin and compliance console
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">
            Vendor approvals, analytics overview, searchable audit log, and order dispute evidence
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/demo"
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Open Demo Lab
          </Link>
          <Button variant="outline" size="sm" onClick={loadAdmin}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </section>

      {/* Pending Vendor Approvals Queue */}
      {(activeTab === 'overview' || activeTab === 'vendors') && pendingVendorQueue.length > 0 && (
        <Card className="border-[var(--amber-border)] bg-[var(--amber-soft)]">
          <CardHeader className="border-[var(--amber-border)]">
            <CardTitle className="text-[var(--amber-text)]">
              Vendor approvals queue ({pendingVendorQueue.length})
            </CardTitle>
            <CardDescription className="text-[var(--amber-text)] opacity-90">
              Review newly registered vendors before they can accept orders
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--amber-border)] p-0">
            {pendingVendorQueue.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
              >
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{v.businessName}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {v.campusLocation} · {v.owner.fullName} ({v.owner.email})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => handleVendorStatus(v.id, 'APPROVED')}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleVendorStatus(v.id, 'SUSPENDED')}
                  >
                    <XCircle className="h-4 w-4" />
                    Suspend
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* KPI Row */}
      {activeTab === 'overview' && (
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verified volume"
          value={formatMinorString(analytics.paidEtbMinor, 'ETB', 2)}
          subtext={`${analytics.paidCount} paid orders`}
          tone="success"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Monitored orders"
          value={analytics.total}
          subtext={`${analytics.pendingCount} pending · ${analytics.failedCount} held`}
          icon={<BarChart3 className="h-5 w-5" />}
        />
        <StatCard
          label="Vendor approvals waiting"
          value={analytics.pendingVendors}
          subtext={`${data.vendors.length} total vendors`}
          tone={analytics.pendingVendors > 0 ? 'warning' : 'default'}
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Verification & security alerts"
          value={
            data.suspiciousActivity.failedVerifications.length +
            data.suspiciousActivity.securityAlerts.length
          }
          subtext={`${data.suspiciousActivity.securityAlerts.length} blocked status override(s)`}
          tone="danger"
          icon={<ShieldAlert className="h-5 w-5" />}
        />
      </section>
      )}

      {/* Analytics Distribution + Health + Mode */}
      {activeTab === 'overview' && (
      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-[var(--verified-text)]" />
              Order outcome breakdown
            </CardTitle>
            <CardDescription>Live database distribution</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div style={{ width: `${pct(analytics.paidCount)}%` }} className="bg-[var(--verified)]" />
              <div style={{ width: `${pct(analytics.pendingCount)}%` }} className="bg-[var(--seal-gold)]" />
              <div style={{ width: `${pct(analytics.failedCount)}%` }} className="bg-[var(--clay)]" />
              <div style={{ width: `${pct(analytics.otherCount)}%` }} className="bg-[var(--text-muted)]" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 text-[var(--text-secondary)]">
              <span>Paid: <strong>{analytics.paidCount}</strong> ({pct(analytics.paidCount)}%)</span>
              <span>Pending: <strong>{analytics.pendingCount}</strong></span>
              <span>Held / Failed: <strong>{analytics.failedCount}</strong></span>
              <span>Expired: <strong>{analytics.otherCount}</strong></span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-[var(--verified-text)]" />
              Adapter health
            </CardTitle>
            <CardDescription>Simulation and test-network status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
              <span className="font-semibold">Simulation adapter</span>
              <span className="font-bold text-[var(--verified-text)]">
                {data.health.simulation.reachable ? 'Operational' : 'Down'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
              <span className="font-semibold">Rafiki testnet</span>
              <span
                className={`font-bold ${
                  data.health.realTestIntegration.reachable
                    ? 'text-[var(--verified-text)]'
                    : 'text-[var(--amber-text)]'
                }`}
              >
                {data.health.realTestIntegration.reachable ? 'Connected' : 'Offline'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {data.health.realTestIntegration.details}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-[var(--verified-text)]" />
              Payment mode
            </CardTitle>
            <CardDescription>Test-network prototype switch</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Active mode</span>
              <StatusBadge status={data.health.activeMode} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={data.health.activeMode === 'SIMULATION' ? 'primary' : 'outline'}
                onClick={() => handleToggleMode('SIMULATION')}
              >
                SIMULATION
              </Button>
              <Button
                size="sm"
                variant={
                  data.health.activeMode === 'REAL_TEST_INTEGRATION' ? 'primary' : 'outline'
                }
                onClick={() => handleToggleMode('REAL_TEST_INTEGRATION')}
              >
                REAL_TEST_INTEGRATION
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 w-fit">
        {[
          ['overview', 'Overview'],
          ['users', `All Users (${data.users.length})`],
          ['vendors', `Vendors (${data.vendors.length})`],
          ['orders', 'Orders & Disputes'],
          ['verification', 'Payment Verification'],
          ['audit', `Audit Logs (${data.auditLogs.length})`],
          ['providers', 'Payment Providers'],
        ].map(([key, label]) => (
          <Link
            key={key}
            href={`/admin?tab=${key}`}
            className={`min-h-10 rounded-full px-4 text-xs font-bold cursor-pointer transition-colors ${
              activeTab === key
                ? 'bg-[var(--ink)] text-[var(--on-ink)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {activeTab === 'overview' && (
        <section className="grid gap-4 lg:grid-cols-2" aria-label="Admin overview">
          <Card>
            <CardHeader><CardTitle>Platform overview</CardTitle><CardDescription>Current records from the JPay Verify database</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"><p className="text-xs text-[var(--text-muted)]">Verified payments</p><p className="mt-1 font-mono text-2xl font-bold">{analytics.paidCount}</p><p className="text-xs text-[var(--text-muted)]">{formatMinorString(analytics.paidEtbMinor, 'ETB', 2)} verified volume</p></div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"><p className="text-xs text-[var(--text-muted)]">Pending orders</p><p className="mt-1 font-mono text-2xl font-bold">{analytics.pendingCount}</p><p className="text-xs text-[var(--text-muted)]">Awaiting confirmation</p></div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"><p className="text-xs text-[var(--text-muted)]">Registered users</p><p className="mt-1 font-mono text-2xl font-bold">{data.users.length}</p></div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"><p className="text-xs text-[var(--text-muted)]">Approved vendors</p><p className="mt-1 font-mono text-2xl font-bold">{data.vendors.filter((vendor) => vendor.status === 'APPROVED').length}</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Operational status</CardTitle><CardDescription>Configured adapter connectivity</CardDescription></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-4 py-3"><span>Simulation adapter</span><StatusBadge status={data.health.simulation.reachable ? 'APPROVED' : 'FAILED'} /></div>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-4 py-3"><span>Open Payments test adapter</span><StatusBadge status={data.health.realTestIntegration.reachable ? 'APPROVED' : 'PENDING'} /></div>
              <p className="text-xs text-[var(--text-muted)]">Connectivity is not evidence of a live settlement route. Review the provider registry for declared capabilities.</p>
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Order monitoring and dispute evidence</CardTitle>
                  <CardDescription>Open any order to inspect the full verification record</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search reference or item…"
                      aria-label="Search orders"
                      className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs focus:border-[var(--verified)] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
                  >
                    <option value="">All statuses</option>
                    <option value="PAID">Paid</option>
                    <option value="AWAITING_PAYMENT">Awaiting payment</option>
                    <option value="PAYMENT_PENDING">Payment pending</option>
                    <option value="NOT_CONFIRMED">Not confirmed</option>
                    <option value="PARTIAL">Partial</option>
                    <option value="DECLINED">Declined</option>
                    <option value="FAILED">Failed</option>
                    <option value="EXPIRED">Expired</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              {data.orders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<BarChart3 className="h-5 w-5" />}
                    title="No matching orders"
                    description="Adjust your search or status filter."
                  />
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Vendor</th>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Dispute evidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                        <td className="px-4 py-3 font-mono font-semibold">{o.orderReference}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{o.vendor.businessName}</td>
                        <td className="px-4 py-3">{o.title}</td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums">
                          {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button size="xs" variant="outline" onClick={() => openDisputeView(o.id)}>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Inspect evidence
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Unconfirmed and security activity</CardTitle>
              <CardDescription>Click any failed verification to inspect order evidence</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 text-xs">
              <div className="space-y-2">
                <h4 className="font-bold text-[var(--text-secondary)]">Failed or unconfirmed checks</h4>
                {data.suspiciousActivity.failedVerifications.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No failed verification attempts recorded.</p>
                ) : (
                  data.suspiciousActivity.failedVerifications.slice(0, 8).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => openDisputeView(a.orderId)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] p-3 text-left text-[var(--amber-text)] hover:opacity-90 cursor-pointer"
                    >
                      <div>
                        <p className="font-mono font-bold">{a.outcome} · {a.order.orderReference}</p>
                        <p>{a.vendor.businessName}</p>
                      </div>
                      <Eye className="h-4 w-4 shrink-0" />
                    </button>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-[var(--text-secondary)]">Blocked security events</h4>
                {data.suspiciousActivity.securityAlerts.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No blocked security events recorded.</p>
                ) : (
                  data.suspiciousActivity.securityAlerts.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] p-3 text-[var(--clay-text)]"
                    >
                      <p className="font-mono font-bold">{s.action}</p>
                      <p className="mt-0.5 opacity-90">
                        Target: {s.entityId} · {new Date(s.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'vendors' && (
        <Card>
          <CardHeader>
            <CardTitle>Campus vendor directory</CardTitle>
            <CardDescription>Approve new vendors or suspend active ones</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Business</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-bold">{v.businessName}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{v.campusLocation}</td>
                    <td className="px-4 py-3 font-mono text-[var(--text-secondary)]">{v.owner.email}</td>
                    <td className="px-4 py-3 font-mono">{v._count.orders}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {v.status !== 'APPROVED' ? (
                        <Button size="xs" onClick={() => handleVendorStatus(v.id, 'APPROVED')}>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      ) : (
                        <Button size="xs" variant="outline" onClick={() => handleVendorStatus(v.id, 'SUSPENDED')}>
                          <XCircle className="h-3.5 w-3.5" />
                          Suspend
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {activeTab === 'audit' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3">
                <CardTitle>Searchable audit log</CardTitle>
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Search action, actor email, entity ID…"
                      aria-label="Search audit log"
                      className="min-h-11 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs focus:border-[var(--verified)] focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs">
                    {[
                      ['ALL', 'All'],
                      ['ALERTS', 'Alerts'],
                      ['VENDOR', 'Vendors'],
                      ['AUTH', 'Auth'],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setAuditActionFilter(k)}
                        className={`min-h-9 rounded-full px-3 font-semibold cursor-pointer ${
                          auditActionFilter === k
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="max-h-[460px] divide-y divide-[var(--border-subtle)] overflow-y-auto p-0 text-xs">
              {filteredAuditLogs.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No matching audit entries"
                    description="Clear the search text or filter chip to see all audit events."
                  />
                </div>
              ) : (
                filteredAuditLogs.map((a) => {
                  const isAlert =
                    a.action.includes('BLOCKED') ||
                    a.action.includes('FAILED') ||
                    a.action.includes('REJECTED');
                  return (
                    <div key={a.id} className="px-6 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            isAlert
                              ? 'bg-[var(--clay-soft)] text-[var(--clay-text)]'
                              : 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                          }`}
                        >
                          {a.action}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[var(--text-secondary)]">
                        <span className="font-mono">{a.entityType}:{a.entityId.slice(0, 14)}</span> ·{' '}
                        {a.actorUser?.email || 'SYSTEM'}
                        {a.previousState || a.newState
                          ? ` (${a.previousState ?? '—'} → ${a.newState ?? '—'})`
                          : ''}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Webhook event log</CardTitle>
              <CardDescription>Signed Rafiki / test-network webhook deliveries</CardDescription>
            </CardHeader>
            <CardContent className="max-h-[460px] space-y-2 overflow-y-auto text-xs">
              {data.webhookEvents.length === 0 ? (
                <EmptyState
                  title="No webhook events yet"
                  description="Delivered webhook events will appear here with signature status."
                />
              ) : (
                data.webhookEvents.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                  >
                    <div className="flex justify-between font-mono font-bold">
                      <span>{w.eventType}</span>
                      <span
                        className={
                          w.signatureValid ? 'text-[var(--verified-text)]' : 'text-[var(--clay-text)]'
                        }
                      >
                        {w.signatureValid ? 'SIG VALID' : 'SIG INVALID'}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-muted)]">
                      {w.externalEventId}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'verification' && (
        <Card>
          <CardHeader>
            <CardTitle>Payment verification logs</CardTitle>
            <CardDescription>Click any entry to open the full order dispute evidence</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {data.verificationLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-[var(--bg-subtle)]"
              >
                <div>
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {log.order.orderReference} · {log.step}
                  </span>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{log.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={
                      log.status === 'PASS' ? 'APPROVED' : log.status === 'FAIL' ? 'FAILED' : 'CREATED'
                    }
                  />
                  <Button size="xs" variant="outline" onClick={() => openDisputeView(log.orderId)}>
                    Evidence
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'users' && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--verified-text)]" />
              <CardTitle>Registered users</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Full name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-bold">{u.fullName}</td>
                    <td className="px-4 py-3 font-mono">{u.email}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {activeTab === 'providers' && (
        <section className="grid gap-4 lg:grid-cols-2" aria-label="Payment provider registry">
          {providers.map((provider) => (
            <Card key={provider.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><CardTitle>{provider.name}</CardTitle><CardDescription className="mt-1">{provider.integrationClass}</CardDescription></div>
                  <StatusBadge status={provider.operationalStatus} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="mb-3 text-xs text-[var(--text-muted)]">Registry status describes implemented code paths. It does not confirm live settlement or a provider partnership.</p>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(provider.capabilities).map(([name, status]) => (
                    <div key={name} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
                      <dt className="capitalize">{name.replace(/([A-Z])/g, ' $1')}</dt><dd><StatusBadge status={status === 'implemented' ? 'APPROVED' : 'UNSUPPORTED'} /></dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          ))}
          {providers.length === 0 && <EmptyState title="Provider registry unavailable" description="Sign in with an administrator account to view provider capabilities." />}
        </section>
      )}

      {/* Dispute / Full Order Verification Evidence Modal */}
      <Modal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title={disputeOrder ? `Dispute evidence · ${disputeOrder.orderReference}` : 'Loading order evidence'}
        subtitle="Full Open Payments & Verification Engine record"
        maxWidthClass="max-w-3xl"
      >
        {disputeLoading ? (
          <p className="py-8 text-center text-xs text-[var(--text-muted)]">
            Loading verification evidence…
          </p>
        ) : disputeOrder ? (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div>
                <p className="font-display text-lg font-bold">{disputeOrder.title}</p>
                <p className="text-[var(--text-secondary)]">
                  Vendor: {disputeOrder.vendor.businessName} ({disputeOrder.vendor.campusLocation})
                  {disputeOrder.studentUser ? ` · Student: ${disputeOrder.studentUser.fullName}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={disputeOrder.paymentMode} />
                <StatusBadge status={disputeOrder.status} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
                <p className="text-[var(--text-muted)]">Campus amount</p>
                <p className="mt-1 font-mono text-base font-bold">
                  {formatMinorString(
                    disputeOrder.displayAmountMinor,
                    disputeOrder.displayCurrency,
                    disputeOrder.displayScale
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
                <p className="text-[var(--text-muted)]">Expected settlement</p>
                <p className="mt-1 font-mono text-base font-bold">
                  {formatMinorString(
                    disputeOrder.settlementAmountMinor,
                    disputeOrder.settlementAssetCode,
                    disputeOrder.settlementAssetScale
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
                <p className="text-[var(--text-muted)]">Vendor wallet</p>
                <p className="mt-1 truncate font-mono text-[11px] font-semibold">
                  {disputeOrder.vendor.wallets[0]?.walletAddress.paymentPointer || '—'}
                </p>
              </div>
            </div>

            {disputeOrder.incomingPayments[0] && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-1">
                <p className="font-bold">Vendor incoming payment</p>
                <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                  {disputeOrder.incomingPayments[0].openPaymentsResourceId}
                </p>
                <p className="font-mono">
                  Received:{' '}
                  {formatMinorString(
                    disputeOrder.incomingPayments[0].receivedAmountMinor,
                    disputeOrder.incomingPayments[0].assetCode,
                    disputeOrder.incomingPayments[0].assetScale
                  )}{' '}
                  · Completed: {String(disputeOrder.incomingPayments[0].completed)}
                </p>
              </div>
            )}

            {disputeOrder.verificationAttempts[0] && (
              <div className="space-y-2">
                <p className="font-bold text-[var(--text-secondary)]">
                  Latest verification check ({disputeOrder.verificationAttempts[0].outcome})
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    ['Vendor match', disputeOrder.verificationAttempts[0].vendorMatched],
                    ['Resource match', disputeOrder.verificationAttempts[0].resourceMatched],
                    ['Not reused', disputeOrder.verificationAttempts[0].notPreviouslyConsumed],
                    ['Not expired', disputeOrder.verificationAttempts[0].notExpired],
                    ['Completed', disputeOrder.verificationAttempts[0].incomingCompleted],
                  ].map(([lbl, ok]) => (
                    <div
                      key={String(lbl)}
                      className={`rounded-xl border px-3 py-2 text-center font-bold ${
                        ok
                          ? 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                          : 'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]'
                      }`}
                    >
                      {String(lbl)}: {ok ? 'PASS' : 'FAIL'}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="font-bold text-[var(--text-secondary)]">Verification timeline</p>
              <div className="max-h-52 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-2xl border border-[var(--border-subtle)]">
                {disputeOrder.verificationLogs.map((l) => (
                  <div key={l.id} className="px-4 py-2.5">
                    <div className="flex justify-between font-mono font-bold">
                      <span>{l.step}</span>
                      <span>{l.status}</span>
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{l.message}</p>
                  </div>
                ))}
              </div>
            </div>

            {disputeOrder.status === 'PAID' && (
              <div className="flex justify-end">
                <Link
                  href={`/receipt/${disputeOrder.id}`}
                  className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
                >
                  Open full receipt
                </Link>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
