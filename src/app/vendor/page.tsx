'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Delete,
  Download,
  ExternalLink,
  Maximize2,
  MonitorSmartphone,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/i18n/use-t';
import { formatMinorString } from '@/lib/utils';

interface VendorOrder {
  id: string;
  orderReference: string;
  title: string;
  description: string | null;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paymentMode: string;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  studentUser?: { fullName: string; email: string } | null;
  metadata?: { qrDataUrl?: string };
  paymentRequests: Array<{ token: string; paymentUrl: string }>;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    receivedAmountMinor: string;
    incomingAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
  }>;
  verificationLogs: Array<{
    id: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
  }>;
}

interface VendorDashboardData {
  vendor: {
    id: string;
    businessName: string;
    category: string;
    campusLocation: string;
    status: string;
    wallets: Array<{
      isPrimary: boolean;
      walletAddress: {
        paymentPointer: string;
        walletAddressUrl: string;
        assetCode: string;
        providerName: string;
      };
    }>;
    products: Array<{
      id: string;
      name: string;
      description: string | null;
      priceMinor: string;
    }>;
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

function statusExplanationKey(status: string) {
  switch (status) {
    case 'PAID':
      return 'status.explain.PAID' as const;
    case 'PAYMENT_PENDING':
    case 'PROCESSING':
    case 'AUTHORIZED':
    case 'AUTHORIZATION_REQUIRED':
      return 'status.explain.PAYMENT_PENDING' as const;
    case 'PARTIAL':
      return 'status.explain.PARTIAL' as const;
    case 'EXPIRED':
      return 'status.explain.EXPIRED' as const;
    case 'NOT_CONFIRMED':
    case 'DECLINED':
    case 'FAILED':
      return 'status.explain.NOT_CONFIRMED' as const;
    default:
      return 'status.explain.AWAITING_PAYMENT' as const;
  }
}

export default function VendorPortalPage() {
  const { t } = useT();
  const { pushToast } = useToast();
  const [data, setData] = useState<VendorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const [title, setTitle] = useState('Campus Order');
  const [description, setDescription] = useState('');
  const [amountDecimal, setAmountDecimal] = useState('95.00');
  const [expiryMinutes, setExpiryMinutes] = useState('15');
  const [creating, setCreating] = useState(false);

  const [walletPointer, setWalletPointer] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [livePolling, setLivePolling] = useState(true);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'ALERTS' | 'EXPIRED'>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/vendor/dashboard');
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Vendor access required. Sign in with a Vendor account.');
        setLoading(false);
        return;
      }
      setData(json);
      setSelectedOrderId((prev) => prev ?? json.orders?.[0]?.id ?? null);
      setError(null);
    } catch {
      setError('Could not load vendor dashboard. Refresh to retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const selectedOrder = useMemo(() => {
    if (!data) return null;
    return data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0] ?? null;
  }, [data, selectedOrderId]);

  useEffect(() => {
    if (!livePolling || !selectedOrder || selectedOrder.status === 'PAID') return;
    const id = window.setInterval(loadDashboard, 5000);
    return () => window.clearInterval(id);
  }, [livePolling, selectedOrder, loadDashboard]);

  const todayTotal = useMemo(() => {
    if (!data) return { minor: '0', count: 0 };
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    let minor = 0n;
    let count = 0;
    for (const o of data.orders) {
      if (o.status === 'PAID' && o.paidAt && new Date(o.paidAt) >= startOfDay) {
        minor += BigInt(o.displayAmountMinor || 0);
        count += 1;
      }
    }
    return { minor: minor.toString(), count };
  }, [data]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter((o) => {
      if (ledgerFilter === 'PAID' && o.status !== 'PAID') return false;
      if (
        ledgerFilter === 'PENDING' &&
        !['CREATED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PROCESSING'].includes(
          o.status
        )
      ) {
        return false;
      }
      if (
        ledgerFilter === 'ALERTS' &&
        !['NOT_CONFIRMED', 'PARTIAL', 'FAILED', 'DECLINED'].includes(o.status)
      ) {
        return false;
      }
      if (ledgerFilter === 'EXPIRED' && o.status !== 'EXPIRED') return false;

      if (ledgerSearch.trim()) {
        const q = ledgerSearch.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          (o.studentUser?.fullName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, ledgerFilter, ledgerSearch]);

  function pressKeypad(key: string) {
    if (key === 'CLEAR') {
      setAmountDecimal('0');
      return;
    }
    if (key === 'BACK') {
      setAmountDecimal((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '.') {
      setAmountDecimal((prev) => (prev.includes('.') ? prev : `${prev}.`));
      return;
    }
    setAmountDecimal((prev) => {
      if (prev === '0' || prev === '0.00') return key;
      const [, dec] = prev.split('.');
      if (dec && dec.length >= 2) return prev;
      return `${prev}${key}`;
    });
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `ui_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({
          vendorId: data?.vendor.id,
          title: title.trim() || 'Campus Order',
          description,
          amountDecimal,
          displayCurrency: 'ETB',
          expiryMinutes: Number(expiryMinutes) || 15,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not create order.',
          actionHint: 'Check your vendor approval status and amount format (e.g. 95.00).',
        });
        return;
      }
      setDescription('');
      await loadDashboard();
      if (json.order?.id) {
        setSelectedOrderId(json.order.id);
        pushToast({
          tone: 'success',
          title: `Order ${json.order.orderReference} ready.`,
          actionHint: 'Show the QR to the student and wait for Paid before releasing.',
        });
      }
    } catch {
      pushToast({
        tone: 'error',
        title: 'Network error creating order.',
        actionHint: 'Check your connection and try again.',
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleVerifyOrder(orderId: string) {
    setVerifyingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Verification check failed.',
          actionHint: 'Wait a moment and check the vendor wallet again.',
        });
      } else {
        pushToast({
          tone: json.verification.verified ? 'success' : 'warning',
          title: `${json.verification.newStatus}: ${json.verification.message}`,
          actionHint: json.verification.verified
            ? 'Safe to release the order.'
            : 'Hold the order until Paid appears.',
        });
      }
      await loadDashboard();
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleConfigureWallet(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/vendor/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentPointer: walletPointer }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: json.error || 'Wallet discovery failed.',
        actionHint: 'Use a valid $ pointer or HTTPS wallet URL.',
      });
    } else {
      pushToast({
        tone: 'success',
        title: `Connected ${json.vendorWallet.walletAddress.paymentPointer}`,
        actionHint: 'New orders will receive funds into this wallet.',
      });
      setWalletPointer('');
      await loadDashboard();
    }
  }

  function handleExportCsv() {
    if (!filteredOrders.length) return;
    const header = [
      'OrderReference',
      'Title',
      'DisplayAmountETB',
      'SettlementAmount',
      'SettlementCurrency',
      'Status',
      'Student',
      'CreatedAt',
      'PaidAt',
    ].join(',');
    const rows = filteredOrders.map((o) =>
      [
        o.orderReference,
        `"${o.title.replace(/"/g, '""')}"`,
        formatMinorString(o.displayAmountMinor, '', o.displayScale).trim(),
        formatMinorString(o.settlementAmountMinor, '', o.settlementAssetScale).trim(),
        o.settlementAssetCode,
        o.status,
        `"${(o.studentUser?.fullName || '').replace(/"/g, '""')}"`,
        o.createdAt,
        o.paidAt || '',
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jpay-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="Vendor console access required"
          description={error || 'Sign in with a Vendor account to create orders and verify payments.'}
          action={
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              {t('nav.signIn')}
            </Link>
          }
        />
      </div>
    );
  }

  const primaryWallet = data.vendor.wallets.find((w) => w.isPrimary) ?? data.vendor.wallets[0];
  const isPaidSelected = selectedOrder?.status === 'PAID';
  const isHoldSelected =
    Boolean(selectedOrder) &&
    ['NOT_CONFIRMED', 'PARTIAL', 'FAILED', 'DECLINED', 'EXPIRED'].includes(selectedOrder!.status);

  return (
    <div id="overview" className="space-y-6">
      {/* Header */}
      <section id="profile" className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {data.vendor.businessName}
            </h1>
            <StatusBadge status={data.vendor.status} />
            <StatusBadge status={data.activePaymentMode} />
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">
            {data.vendor.category} · {data.vendor.campusLocation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/vendor/counter"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-xs font-bold text-[var(--on-ink)] hover:opacity-90 dark:bg-[var(--bg-raised)]"
          >
            <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
            {t('nav.counter')}
          </Link>
          <label className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={livePolling}
              onChange={(e) => setLivePolling(e.target.checked)}
              className="accent-[var(--verified)]"
            />
            Live refresh
          </label>
          <Button variant="outline" size="sm" onClick={loadDashboard}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </section>

      {/* Metrics + Today's Total */}
      <section id="analytics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Today's verified total"
          value={formatMinorString(todayTotal.minor, 'ETB', 2)}
          subtext={`${todayTotal.count} paid today`}
          tone="success"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="All-time verified (ETB)"
          value={formatMinorString(data.metrics.verifiedEtbMinor, 'ETB', 2)}
          subtext={`${data.metrics.paidCount} confirmed orders`}
          tone="default"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label={`Settlement (${data.metrics.settlementAssetCode})`}
          value={formatMinorString(
            data.metrics.verifiedSettlementMinor,
            data.metrics.settlementAssetCode,
            2
          )}
          subtext={`${data.metrics.pendingCount} pending right now`}
          tone="info"
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          label="Held / unconfirmed"
          value={data.metrics.alertCount}
          subtext="Partial, failed, declined, or unconfirmed"
          tone={data.metrics.alertCount > 0 ? 'danger' : 'default'}
          icon={<AlertCircle className="h-5 w-5" />}
        />
      </section>

      {/* POS Keypad + Current Order Live Status + Side Recent Orders */}
      <section id="orders" className="grid gap-6 lg:grid-cols-12">
        {/* POS Order Creator */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>New POS order</CardTitle>
            <CardDescription>
              Tap an amount or menu item, then create the order QR.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.vendor.products.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">Quick-add items</p>
                <div className="flex flex-wrap gap-2">
                  {data.vendor.products.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setTitle(prod.name);
                        setDescription(prod.description || '');
                        setAmountDecimal((Number(prod.priceMinor) / 100).toFixed(2));
                      }}
                      className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--verified)] hover:bg-[var(--mint-wash)] cursor-pointer"
                    >
                      {prod.name} ·{' '}
                      <span className="font-mono font-bold">
                        {(Number(prod.priceMinor) / 100).toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div>
                <label htmlFor="pos-amount" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Amount (ETB)
                </label>
                <input
                  id="pos-amount"
                  required
                  inputMode="decimal"
                  value={amountDecimal}
                  onChange={(e) => setAmountDecimal(e.target.value)}
                  className="min-h-16 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-right font-mono text-4xl font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                />
              </div>

              {/* Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2" aria-label="Numeric keypad">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => pressKeypad(k)}
                    aria-label={k === 'BACK' ? 'Backspace' : `Digit ${k}`}
                    className="flex min-h-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:scale-95 cursor-pointer"
                  >
                    {k === 'BACK' ? <Delete className="h-5 w-5" /> : k}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pos-title" className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Item label
                  </label>
                  <input
                    id="pos-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Cafeteria meal"
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pos-expiry" className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Expiry (min)
                  </label>
                  <input
                    id="pos-expiry"
                    type="number"
                    min={1}
                    max={1440}
                    value={expiryMinutes}
                    onChange={(e) => setExpiryMinutes(e.target.value)}
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={creating}>
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {creating ? 'Creating order…' : 'Create order and show QR'}
              </Button>
            </form>

            {/* Merchant Wallet */}
            <div id="settings" className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Vendor wallet</p>
              {primaryWallet && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs">
                  <p className="font-mono font-semibold text-[var(--text-primary)] break-all">
                    {primaryWallet.walletAddress.paymentPointer}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {primaryWallet.walletAddress.providerName} · {primaryWallet.walletAddress.assetCode}
                  </p>
                </div>
              )}
              <form onSubmit={handleConfigureWallet} className="flex gap-2">
                <input
                  value={walletPointer}
                  onChange={(e) => setWalletPointer(e.target.value)}
                  placeholder="$happy-life-bank-backend/accounts/..."
                  aria-label="Update vendor wallet pointer"
                  className="min-h-11 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                />
                <Button type="submit" variant="outline" size="sm">
                  Connect
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>

        {/* Live Status Card + Side Recent Orders */}
        <div className="space-y-6 lg:col-span-7">
          <Card id="qr">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-mono">
                    {selectedOrder ? selectedOrder.orderReference : 'Current order'}
                  </CardTitle>
                  <CardDescription>
                    {selectedOrder
                      ? selectedOrder.title
                      : 'Create an order or pick one from recent orders'}
                  </CardDescription>
                </div>
                {selectedOrder && (
                  <div className="flex items-center gap-2">
                    <ExpiryCountdown
                      expiresAt={selectedOrder.expiresAt}
                      isTerminal={selectedOrder.status === 'PAID' || selectedOrder.status === 'EXPIRED'}
                    />
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {selectedOrder ? (
                <div className="grid gap-6 md:grid-cols-12">
                  <div className="flex flex-col items-center space-y-3 md:col-span-5">
                    {selectedOrder.metadata?.qrDataUrl ? (
                      <>
                        <img
                          src={selectedOrder.metadata.qrDataUrl}
                          alt={`QR code for ${selectedOrder.orderReference}`}
                          className="h-48 w-48 rounded-2xl border border-[var(--border-subtle)] bg-white p-3"
                        />
                        <Button variant="outline" size="sm" onClick={() => setQrModalOpen(true)} className="w-full">
                          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Enlarge QR
                        </Button>
                      </>
                    ) : (
                      <div className="flex h-48 w-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
                        Historical order
                      </div>
                    )}

                    <div className="w-full space-y-2 text-center">
                      <p className="font-mono text-2xl font-bold tabular-nums">
                        {formatMinorString(
                          selectedOrder.displayAmountMinor,
                          selectedOrder.displayCurrency,
                          selectedOrder.displayScale
                        )}
                      </p>
                      {selectedOrder.paymentRequests[0] && (
                        <div className="flex flex-col gap-2 pt-1">
                          <Link
                            href={`/pay/${selectedOrder.paymentRequests[0].token}`}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--ink)] px-4 text-xs font-bold text-[var(--on-ink)] hover:opacity-90"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Open checkout link
                          </Link>
                          <CopyButton
                            value={
                              typeof window !== 'undefined'
                                ? `${window.location.origin}/pay/${selectedOrder.paymentRequests[0].token}`
                                : selectedOrder.paymentRequests[0].paymentUrl
                            }
                            label="Copy payment URL"
                            toastMessage="Checkout link copied."
                            className="w-full justify-center"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Large Live Status Explanation */}
                  <div className="space-y-4 md:col-span-7">
                    <div
                      className={`rounded-[24px] border p-5 ${
                        isPaidSelected
                          ? 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                          : isHoldSelected
                          ? 'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]'
                          : 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-2xl font-black">
                          {t(`status.${selectedOrder.status}` as never)}
                        </span>
                        {isPaidSelected ? (
                          <CheckCircle2 className="h-6 w-6 shrink-0" />
                        ) : (
                          <Clock className="h-6 w-6 shrink-0" />
                        )}
                      </div>
                      <p className="mt-2 text-sm font-semibold leading-relaxed">
                        {t(statusExplanationKey(selectedOrder.status))}
                      </p>
                      {selectedOrder.paidAt && (
                        <p className="mt-2 font-mono text-xs opacity-90">
                          {new Date(selectedOrder.paidAt).toLocaleString()}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant={isPaidSelected ? 'outline' : 'primary'}
                        disabled={verifyingId === selectedOrder.id}
                        onClick={() => handleVerifyOrder(selectedOrder.id)}
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {verifyingId === selectedOrder.id ? 'Checking wallet…' : 'Check vendor wallet'}
                      </Button>
                      {isPaidSelected && (
                        <Link
                          href={`/receipt/${selectedOrder.id}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-4 text-xs font-bold text-[var(--verified-text)]"
                        >
                          <Receipt className="h-4 w-4" aria-hidden="true" />
                          {t('receipt.open')}
                        </Link>
                      )}
                    </div>

                    <div id="incoming">
                    {selectedOrder.incomingPayments[0] ? (
                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-xs space-y-1">
                        <p className="font-semibold text-[var(--text-primary)]">
                          Vendor incoming payment
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                          {selectedOrder.incomingPayments[0].openPaymentsResourceId}
                        </p>
                        <p className="font-mono text-[var(--text-secondary)]">
                          Received:{' '}
                          <strong>
                            {formatMinorString(
                              selectedOrder.incomingPayments[0].receivedAmountMinor,
                              selectedOrder.incomingPayments[0].assetCode,
                              selectedOrder.incomingPayments[0].assetScale
                            )}
                          </strong>{' '}
                          / Expected:{' '}
                          {formatMinorString(
                            selectedOrder.incomingPayments[0].incomingAmountMinor,
                            selectedOrder.incomingPayments[0].assetCode,
                            selectedOrder.incomingPayments[0].assetScale
                          )}
                        </p>
                      </div>
                    ) : <p className="text-xs text-[var(--text-muted)]">Incoming payment details appear when a QR request is created.</p>}
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={<QrCode className="h-6 w-6" />}
                  title={t('empty.orders')}
                  description="Use the keypad on the left to create your first order QR."
                />
              )}
            </CardContent>
          </Card>

          {/* Recent Orders & Ledger */}
          <Card id="requests">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle id="transactions">Recent orders & transactions</CardTitle>
                  <CardDescription>Select any order to inspect or re-check</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Search ref or item…"
                      aria-label="Search vendor orders"
                      className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-3 text-xs focus:border-[var(--verified)] focus:outline-none"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportCsv}
                    disabled={filteredOrders.length === 0}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    CSV
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {([
                  ['ALL', 'All'],
                  ['PAID', 'Paid'],
                  ['PENDING', 'Pending'],
                  ['ALERTS', 'Held'],
                  ['EXPIRED', 'Expired'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLedgerFilter(key)}
                    className={`min-h-9 rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
                      ledgerFilter === key
                        ? 'bg-[var(--ink)] text-[var(--on-ink)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              {filteredOrders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<QrCode className="h-5 w-5" />}
                    title={t('empty.orders')}
                    description="Adjust your filter or create a new order on the keypad."
                  />
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredOrders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`cursor-pointer transition-colors hover:bg-[var(--bg-subtle)] ${
                          selectedOrder?.id === order.id ? 'bg-[var(--mint-wash)]/60' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-semibold">{order.orderReference}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{order.title}</td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums">
                          {formatMinorString(
                            order.displayAmountMinor,
                            order.displayCurrency,
                            order.displayScale
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {order.status === 'PAID' && (
                              <Link
                                href={`/receipt/${order.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex min-h-9 items-center rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-3 font-bold text-[var(--verified-text)]"
                              >
                                Receipt
                              </Link>
                            )}
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleVerifyOrder(order.id);
                              }}
                            >
                              Verify
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <Card id="help">
        <CardHeader><CardTitle>Help & Support</CardTitle><CardDescription>Payment acceptance guidance</CardDescription></CardHeader>
        <CardContent className="flex flex-col justify-between gap-3 text-sm sm:flex-row sm:items-center">
          <p className="text-[var(--text-secondary)]">Keep goods on hold until the status shows Paid. QR requests and transaction records on this page belong to your business account.</p>
          <Link href="/#how" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]">How payment works</Link>
        </CardContent>
      </Card>

      <Modal
        open={qrModalOpen && Boolean(selectedOrder?.metadata?.qrDataUrl)}
        onClose={() => setQrModalOpen(false)}
        title={data.vendor.businessName}
        subtitle={selectedOrder ? `${selectedOrder.title} · ${selectedOrder.orderReference}` : ''}
        maxWidthClass="max-w-md"
      >
        {selectedOrder?.metadata?.qrDataUrl && (
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="flex items-center gap-2">
              <StatusBadge status={selectedOrder.status} />
              <ExpiryCountdown
                expiresAt={selectedOrder.expiresAt}
                isTerminal={selectedOrder.status === 'PAID'}
              />
            </div>
            <img
              src={selectedOrder.metadata.qrDataUrl}
              alt="Counter QR Code"
              className="h-64 w-64 rounded-2xl border border-[var(--border-subtle)] bg-white p-3"
            />
            <p className="font-mono text-3xl font-bold tabular-nums">
              {formatMinorString(
                selectedOrder.displayAmountMinor,
                selectedOrder.displayCurrency,
                selectedOrder.displayScale
              )}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
