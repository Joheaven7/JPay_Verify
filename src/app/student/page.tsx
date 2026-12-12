'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  CreditCard,
  QrCode,
  Receipt,
  Store,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface StudentOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  vendor: { businessName: string; campusLocation: string };
  paymentRequests: Array<{ token: string }>;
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
    vendor: { businessName: string };
    paymentRequests: Array<{ token: string }>;
  }>;
}

export default function StudentOverviewPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scannerActive, setScannerActive] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load student overview.');
          return;
        }
        setData(json);
      })
      .catch(() => setError('Network error loading student overview.'))
      .finally(() => setLoading(false));

    return () => {
      scannerRef.current?.stop().catch(() => {});
    };
  }, []);

  const stats = useMemo(() => {
    if (!data) return { total: 0, paid: 0, pending: 0, failed: 0, paidEtbMinor: '0' };
    let paid = 0;
    let pending = 0;
    let failed = 0;
    let paidEtb = 0n;
    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paid += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        ['CREATED', 'AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PAYMENT_PENDING', 'PROCESSING'].includes(
          o.status
        )
      ) {
        pending += 1;
      } else {
        failed += 1;
      }
    }
    return {
      total: data.orders.length,
      paid,
      pending,
      failed,
      paidEtbMinor: paidEtb.toString(),
    };
  }, [data]);

  function openPayLink(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      pushToast({ title: 'Enter a checkout link or token.', tone: 'warning' });
      return;
    }
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const url = new URL(trimmed);
        const m = url.pathname.match(/\/pay\/([^/]+)/);
        if (m?.[1]) {
          router.push(`/pay/${m[1]}`);
          return;
        }
      }
    } catch {
      // treat as token
    }
    router.push(`/pay/${trimmed.replace(/^.*\/pay\//, '')}`);
  }

  async function toggleScanner() {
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
          const qr = new Html5Qrcode('student-overview-qr');
          scannerRef.current = qr;
          await qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (text) => {
              qr.stop().catch(() => {});
              setScannerActive(false);
              openPayLink(text);
            },
            () => {}
          );
        } catch (err) {
          setScannerActive(false);
          setScanError(
            err instanceof Error
              ? `Camera unavailable: ${err.message}. Paste the checkout link below.`
              : 'Camera permission unavailable. Paste the checkout link below.'
          );
        }
      }, 100);
    } catch {
      setScanError('QR scanner failed to start.');
    }
  }

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <EmptyState
        icon={<QrCode className="h-6 w-6" />}
        title="Student access required"
        description={error || 'Sign in with a Student account.'}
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
        title={`Welcome, ${data.student.fullName}`}
        description={`${data.student.profile?.department || 'Student'} · ${data.student.profile?.campus || 'Jimma University'}`}
        badges={
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs font-semibold">
            {data.student.profile?.studentIdNumber || 'STUDENT'}
          </span>
        }
        actions={
          <>
            <Link
              href="/student/vendors"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold hover:bg-[var(--bg-subtle)]"
            >
              <Store className="h-4 w-4" />
              Discover Vendors
            </Link>
            <Link
              href="/student/reports"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
            >
              <BarChart3 className="h-4 w-4" />
              Payment Reports
            </Link>
          </>
        }
      />

      {/* Real DB KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total payments"
          value={stats.total}
          subtext="All payment requests associated with you"
          icon={<CreditCard className="h-5 w-5" />}
        />
        <StatCard
          label="Successful payments"
          value={stats.paid}
          subtext={`Verified spend: ${formatMinorString(stats.paidEtbMinor, 'ETB', 2)}`}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="Pending payments"
          value={stats.pending}
          subtext="Awaiting consent or verification"
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Failed / expired"
          value={stats.failed}
          subtext="Declined, partial, or expired"
          tone="danger"
          icon={<XCircle className="h-5 w-5" />}
        />
      </section>

      {/* Scanner Quick Action + Quick Navigation */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[28px] bg-[var(--ink)] p-6 text-[var(--on-ink)] shadow-[var(--shadow-lift)] lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--seal-gold)]">
            Start payment
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold">Scan vendor QR</h2>
          <p className="mt-1.5 text-xs text-[var(--on-ink-secondary)]">
            Scan a merchant QR at the counter or paste a checkout link. Orders only become Paid after independent verification.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant={scannerActive ? 'danger' : 'primary'}
              onClick={toggleScanner}
            >
              {scannerActive ? (
                <>
                  <CameraOff className="h-4 w-4" /> Stop camera
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" /> Open QR scanner
                </>
              )}
            </Button>
            <Link
              href="/student/wallets"
              className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-4 text-xs font-bold text-white hover:bg-white/10"
            >
              Manage wallets
            </Link>
          </div>
          {scannerActive && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--verified)] bg-black p-1">
              <div id="student-overview-qr" />
            </div>
          )}
          {scanError && (
            <p role="alert" className="mt-3 rounded-2xl bg-[var(--amber-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--amber-text)]">
              {scanError}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              openPayLink(manualInput);
            }}
            className="mt-5 flex gap-2 border-t border-white/15 pt-4"
          >
            <input
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Paste /pay/... link or token"
              aria-label="Payment link or token"
              className="min-h-11 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-xs text-white placeholder:text-white/50 focus:outline-none"
            />
            <Button type="submit" variant="gold" size="sm">
              Open
            </Button>
          </form>
        </div>

        {/* Open Campus Requests */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Open campus requests</CardTitle>
                <CardDescription>Live unpaid orders from approved campus vendors</CardDescription>
              </div>
              <Link href="/student/vendors" className="text-xs font-bold text-[var(--verified-text)] hover:underline">
                All vendors →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.openRequests.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<QrCode className="h-5 w-5" />}
                  title="No open requests right now"
                  description="Browse approved campus vendors or scan a counter QR."
                  action={
                    <Link href="/student/vendors" className="inline-flex min-h-10 items-center rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white">
                      Discover vendors
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                {data.openRequests.slice(0, 5).map((req) => (
                  <div key={req.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{req.title}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {req.vendor.businessName} · <span className="font-mono">{req.orderReference}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-xs font-bold">
                        {formatMinorString(req.displayAmountMinor, req.displayCurrency, req.displayScale)}
                      </span>
                      {req.paymentRequests[0] && (
                        <Link
                          href={`/pay/${req.paymentRequests[0].token}`}
                          className="inline-flex min-h-10 items-center gap-1 rounded-full bg-[var(--verified)] px-3.5 text-xs font-bold text-white"
                        >
                          Pay <ArrowRight className="h-3.5 w-3.5" />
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

      {/* Recent Transactions Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Recent payment activity</CardTitle>
              <CardDescription>Click any record to inspect full payment details</CardDescription>
            </div>
            <div className="flex gap-3 text-xs font-bold">
              <Link href="/student/payments" className="text-[var(--verified-text)] hover:underline">
                My Payments →
              </Link>
              <Link href="/student/transactions" className="text-[var(--verified-text)] hover:underline">
                All Transactions →
              </Link>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {data.orders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title="No payments yet"
                description="Discover a campus vendor or scan a QR code to make your first payment."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                  <th className="px-5 py-3 font-semibold">Vendor</th>
                  <th className="px-5 py-3 font-semibold">Item</th>
                  <th className="px-5 py-3 font-semibold">Amount</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.orders.slice(0, 6).map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-mono font-bold">{o.orderReference}</td>
                    <td className="px-5 py-3">{o.vendor.businessName}</td>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{o.title}</td>
                    <td className="px-5 py-3 font-mono font-bold tabular-nums">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/student/payments/${o.id}`}
                        className="font-bold text-[var(--verified-text)] hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
