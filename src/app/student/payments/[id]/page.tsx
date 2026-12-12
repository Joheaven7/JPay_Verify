'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Receipt, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface PaymentDetailOrder {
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
  createdAt: string;
  paidAt: string | null;
  vendor: {
    businessName: string;
    campusLocation: string;
    wallets: Array<{
      walletAddress: { paymentPointer: string; providerName: string };
    }>;
  };
  quotes: Array<{
    senderWallet: { paymentPointer: string; providerName: string };
    debitAmountMinor: string;
    debitAssetCode: string;
    debitAssetScale: number;
  }>;
  verificationAttempts: Array<{
    id: string;
    outcome: string;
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
  paymentRequests: Array<{ token: string }>;
}

export default function StudentPaymentDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<PaymentDetailOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/orders/${params.id}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load payment details.');
          return;
        }
        setOrder(json.order);
      })
      .catch(() => setError('Network error loading payment details.'))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <DashboardSkeleton />;

  if (error || !order) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6" />}
        title="Payment unavailable"
        description={error || 'You do not have access to this payment record.'}
        action={
          <Link href="/student/payments" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            Back to My Payments
          </Link>
        }
      />
    );
  }

  const latestAttempt = order.verificationAttempts[0];

  return (
    <div className="space-y-6">
      <Link
        href="/student/payments"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Payments
      </Link>

      <PageHeader
        title={order.title}
        description={`${order.orderReference} · ${order.vendor.businessName} (${order.vendor.campusLocation})`}
        badges={
          <>
            <StatusBadge status={order.paymentMode} />
            <StatusBadge status={order.status} />
          </>
        }
        actions={
          <>
            {order.status === 'PAID' ? (
              <Link
                href={`/receipt/${order.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
              >
                <Receipt className="h-4 w-4" />
                Open Receipt
              </Link>
            ) : order.paymentRequests[0] ? (
              <Link
                href={`/pay/${order.paymentRequests[0].token}`}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
              >
                Continue Checkout
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment summary</CardTitle>
            <CardDescription>Verified details from PostgreSQL (no private tokens exposed)</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Reference</dt>
                <dd className="font-mono font-bold">{order.orderReference}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Requested amount</dt>
                <dd className="font-mono font-bold">
                  {formatMinorString(order.displayAmountMinor, order.displayCurrency, order.displayScale)}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Settlement asset</dt>
                <dd className="font-mono font-bold">
                  {formatMinorString(
                    order.settlementAmountMinor,
                    order.settlementAssetCode,
                    order.settlementAssetScale
                  )}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Created at</dt>
                <dd className="font-mono">{new Date(order.createdAt).toLocaleString()}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Provider</dt>
                <dd>{order.quotes[0]?.senderWallet.providerName || order.vendor.wallets[0]?.walletAddress.providerName || order.paymentMode}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-[var(--text-muted)]">Verification outcome</dt>
                <dd className="font-mono font-bold">{latestAttempt?.outcome || 'Awaiting verification'}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Verification timeline</CardTitle>
            <CardDescription>Server-recorded steps leading to current status</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {order.verificationLogs.length === 0 ? (
              <div className="p-6 text-[var(--text-muted)]">No verification events logged yet.</div>
            ) : (
              order.verificationLogs.map((l) => (
                <div key={l.id} className="flex items-start justify-between gap-3 px-6 py-3.5">
                  <div>
                    <p className="font-mono font-bold text-[var(--text-primary)]">{l.step}</p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{l.message}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold">
                    {l.status === 'PASS' && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--verified-text)]" />}
                    {l.status}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
