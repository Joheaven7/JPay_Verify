'use client';

import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  QrCode,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/i18n/use-t';
import { formatMinorString } from '@/lib/utils';

interface StudentOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  vendor: { businessName: string; campusLocation: string };
  paymentRequests: Array<{ token: string }>;
  incomingPayments: Array<{ openPaymentsResourceId: string }>;
}

interface StudentDashboardData {
  student: {
    id: string;
    fullName: string;
    email: string;
    profile?: {
      studentIdNumber: string;
      department: string;
      campus: string;
      defaultWallet?: {
        paymentPointer: string;
        providerName: string;
        assetCode: string;
      };
    };
  };
  orders: StudentOrder[];
  openRequests: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    vendor: { businessName: string; campusLocation: string };
    paymentRequests: Array<{ token: string }>;
  }>;
}

export default function StudentPortalPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useT();
  const { pushToast } = useToast();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scannerActive, setScannerActive] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED'>(searchParams.get('view') === 'receipts' ? 'PAID' : 'ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [walletPointer, setWalletPointer] = useState('');
  const [walletSaving, setWalletSaving] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  useEffect(() => {
    const view = searchParams.get('view');
    setStatusTab(view === 'receipts' ? 'PAID' : 'ALL');
  }, [searchParams]);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load student portal. Sign in with a Student account.');
          return;
        }
        setData(json);
      })
      .catch(() => setError('Network error while loading your student dashboard. Refresh to retry.'))
      .finally(() => setLoading(false));

    return () => {
      scannerRef.current?.stop().catch(() => {});
    };
  }, []);

  const stats = useMemo(() => {
    if (!data) return { paidCount: 0, paidEtbMinor: '0', pendingCount: 0 };
    let paidCount = 0;
    let paidEtb = 0n;
    let pendingCount = 0;
    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'PAYMENT_PENDING', 'PROCESSING'].includes(
          o.status
        )
      ) {
        pendingCount += 1;
      }
    }
    return { paidCount, paidEtbMinor: paidEtb.toString(), pendingCount };
  }, [data]);

  async function connectWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWalletSaving(true);
    try {
      const response = await fetch('/api/student/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentPointer: walletPointer }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not connect wallet');
      pushToast({ title: 'Wallet address connected. Provider authorization is still required for each payment.', tone: 'success' });
      setWalletPointer('');
      const refreshed = await fetch('/api/student/dashboard');
      if (refreshed.ok) setData(await refreshed.json());
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not connect wallet', tone: 'error' });
    } finally {
      setWalletSaving(false);
    }
  }

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter((o) => {
      if (statusTab === 'PAID' && o.status !== 'PAID') return false;
      if (
        statusTab === 'PENDING' &&
        !['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PAYMENT_PENDING', 'PROCESSING', 'NOT_CONFIRMED'].includes(
          o.status
        )
      ) {
        return false;
      }
      if (
        statusTab === 'FAILED' &&
        !['DECLINED', 'FAILED', 'EXPIRED', 'PARTIAL'].includes(o.status)
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          o.vendor.businessName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, statusTab, searchTerm]);

  function navigateToPaymentTarget(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      pushToast({
        title: 'No payment link entered.',
        actionHint: 'Paste a /pay/... link or token from the vendor.',
        tone: 'warning',
      });
      return;
    }
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const url = new URL(trimmed);
        const match = url.pathname.match(/\/pay\/([^/]+)/);
        if (match?.[1]) {
          router.push(`/pay/${match[1]}`);
          return;
        }
      }
    } catch {
      // treat as token
    }
    const cleaned = trimmed.replace(/^.*\/pay\//, '');
    router.push(`/pay/${cleaned}`);
  }

  async function toggleCameraScanner() {
    if (scannerActive) {
      await scannerRef.current?.stop().catch(() => {});
      scannerRef.current = null;
      setScannerActive(false);
      return;
    }

    setScanError(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      setScannerActive(true);
      window.setTimeout(async () => {
        try {
          const qr = new Html5Qrcode('student-qr-reader');
          scannerRef.current = qr;
          await qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
              qr.stop().catch(() => {});
              setScannerActive(false);
              navigateToPaymentTarget(decodedText);
            },
            () => {}
          );
        } catch (err) {
          setScannerActive(false);
          setScanError(
            err instanceof Error
              ? `Camera unavailable: ${err.message}. Paste the payment link below instead.`
              : 'Camera permission unavailable. Paste the payment link below instead.'
          );
        }
      }, 100);
    } catch {
      setScanError('QR scanner failed to start. Paste the payment link below instead.');
    }
  }

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          icon={<QrCode className="h-6 w-6" />}
          title="Student access required"
          description={error || 'Sign in with a Student account to scan and pay campus orders.'}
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

  return (
    <div id="overview" className="space-y-6">
      {/* Header & Student Wallet */}
      <section id="profile" className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {data.student.fullName}
            </h1>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text-secondary)]">
              {data.student.profile?.studentIdNumber || 'JU STUDENT'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">
            {data.student.profile?.department} · {data.student.profile?.campus}
          </p>
        </div>

        <div id="wallets" className="w-full max-w-xl space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs lg:w-auto">
          {data.student.profile?.defaultWallet && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-wash)] text-[var(--verified-text)]">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-mono font-semibold text-[var(--text-primary)] max-w-[240px]">
                  {data.student.profile.defaultWallet.paymentPointer}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {data.student.profile.defaultWallet.providerName}
                </p>
              </div>
            </div>
            <CopyButton
              value={data.student.profile.defaultWallet.paymentPointer}
              label="Copy"
              toastMessage="Wallet pointer copied."
            />
          </div>
          )}
          <form id="settings" onSubmit={connectWallet} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="student-wallet-pointer">Payment pointer</label>
            <input
              id="student-wallet-pointer"
              value={walletPointer}
              onChange={(event) => setWalletPointer(event.target.value)}
              placeholder="$wallet.example/alice"
              className="min-h-10 min-w-0 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 font-mono text-xs"
              required
            />
            <Button type="submit" size="sm" disabled={walletSaving}>
              {walletSaving ? 'Connecting…' : 'Connect wallet'}
            </Button>
          </form>
          <p className="text-[10px] text-[var(--text-muted)]">Discovery links the address to this account. Your wallet provider must separately authorize each payment.</p>
        </div>
      </section>

      {/* Primary Action: Large Scan-to-Pay Panel */}
      <section id="make-payment" className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[28px] bg-[var(--ink)] p-6 text-[var(--on-ink)] shadow-[var(--shadow-lift)] sm:p-8 lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--seal-gold)]">
            Primary action
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold">Scan to pay</h2>
          <p className="mt-2 text-sm text-[var(--on-ink-secondary)]">
            Scan the vendor&apos;s counter QR or paste the checkout link. Your receipt only turns Paid after the vendor wallet confirms.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="lg"
              variant={scannerActive ? 'danger' : 'primary'}
              onClick={toggleCameraScanner}
              className="w-full sm:w-auto"
            >
              {scannerActive ? (
                <>
                  <CameraOff className="h-5 w-5" aria-hidden="true" /> Stop camera
                </>
              ) : (
                <>
                  <Camera className="h-5 w-5" aria-hidden="true" /> Scan vendor QR
                </>
              )}
            </Button>
            <span className="text-xs text-[var(--on-ink-muted)]">
              Works with phone or laptop cameras
            </span>
          </div>

          {scannerActive && (
            <div className="mt-4 overflow-hidden rounded-2xl border-2 border-[var(--verified)] bg-black p-1">
              <div id="student-qr-reader" className="overflow-hidden rounded-xl" />
            </div>
          )}

          {scanError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-xs font-semibold text-[var(--amber-text)]"
            >
              {scanError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateToPaymentTarget(manualInput);
            }}
            className="mt-6 border-t border-white/15 pt-5"
          >
            <label htmlFor="manual-pay-link" className="mb-2 block text-xs font-semibold text-[var(--on-ink-secondary)]">
              Or paste payment link / token
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="manual-pay-link"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Paste /pay/... link or token"
                className="min-h-11 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-sm text-white placeholder:text-white/50 focus:border-[var(--seal-gold)] focus:outline-none"
              />
              <Button type="submit" variant="gold" size="md">
                Open
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </div>

        {/* Open Orders Ready to Pay */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Open campus orders</CardTitle>
            <CardDescription>
              Live unpaid orders waiting at campus counters
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.openRequests.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<QrCode className="h-5 w-5" />}
                  title="No open orders right now"
                  description="Ask a vendor to create an order and show their QR code."
                />
              </div>
            ) : (
              <div className="max-h-[360px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
                {data.openRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 px-6 py-4 hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {req.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                        {req.vendor.businessName} ·{' '}
                        <span className="font-mono">{req.orderReference}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                        {formatMinorString(
                          req.displayAmountMinor,
                          req.displayCurrency,
                          req.displayScale
                        )}
                      </span>
                      {req.paymentRequests[0] && (
                        <Link
                          href={`/pay/${req.paymentRequests[0].token}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
                        >
                          Pay
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Metrics Row */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Verified spend"
          value={formatMinorString(stats.paidEtbMinor, 'ETB', 2)}
          subtext={`${stats.paidCount} confirmed receipt${stats.paidCount === 1 ? '' : 's'}`}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="In-progress orders"
          value={stats.pendingCount}
          subtext="Waiting for consent or vendor confirmation"
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Open counter requests"
          value={data.openRequests.length}
          subtext="Active QR codes ready to scan"
          tone="info"
          icon={<QrCode className="h-5 w-5" />}
        />
      </section>

      {/* Recent Receipts & Orders */}
      <Card id="history">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Recent orders and receipts</CardTitle>
              <CardDescription>
                Every receipt reflects server-verified vendor wallet confirmation
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search vendor or reference..."
                  aria-label="Search orders"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-10 pr-4 text-xs text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                />
              </div>
              <div id="receipts" className="flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs">
                {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusTab(tab)}
                    className={`min-h-9 rounded-full px-3 font-semibold transition-colors cursor-pointer ${
                      statusTab === tab
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab === 'ALL'
                      ? 'All'
                      : tab === 'PAID'
                      ? 'Paid'
                      : tab === 'PENDING'
                      ? 'Pending'
                      : 'Unpaid'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title={t('empty.student')}
                description="Scan a vendor QR code above or open a live request to start."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Reference</th>
                  <th className="px-5 py-3.5 font-semibold">Vendor</th>
                  <th className="px-5 py-3.5 font-semibold">Item</th>
                  <th className="px-5 py-3.5 font-semibold">Amount</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[var(--text-primary)]">
                      {order.orderReference}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">
                      {order.vendor.businessName}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-primary)]">{order.title}</td>
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums text-[var(--text-primary)]">
                      {formatMinorString(
                        order.displayAmountMinor,
                        order.displayCurrency,
                        order.displayScale
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {order.status === 'PAID' && (
                          <Link
                            href={`/receipt/${order.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-3.5 font-bold text-[var(--verified-text)] hover:opacity-90"
                          >
                            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('receipt.open')}
                          </Link>
                        )}
                        {order.paymentRequests[0] && (
                          <Link
                            href={`/pay/${order.paymentRequests[0].token}`}
                            className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-3 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                          >
                            Details
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      <Card id="help">
        <CardHeader><CardTitle>Help & Support</CardTitle><CardDescription>Quick guidance for paying and checking your receipts</CardDescription></CardHeader>
        <CardContent className="flex flex-col justify-between gap-3 text-sm sm:flex-row sm:items-center">
          <p className="text-[var(--text-secondary)]">Only continue after your wallet provider shows the payment request. A JPay receipt is marked Paid after the vendor payment is independently verified.</p>
          <Link href="/#how" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]">How payment works</Link>
        </CardContent>
      </Card>
    </div>
  );
}
