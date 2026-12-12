'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Receipt, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface VendorOrderDetail {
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
  metadata?: { qrDataUrl?: string };
  studentUser?: { fullName: string; email: string } | null;
  paymentRequests: Array<{ token: string; paymentUrl: string }>;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    incomingAmountMinor: string;
    receivedAmountMinor: string;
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

export default function VendorOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const [order, setOrder] = useState<VendorOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/orders/${params.id}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Order unavailable.');
      setLoading(false);
      return;
    }
    setOrder(json.order);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function checkWallet() {
    if (!order) return;
    setVerifying(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: json.error || 'Verification failed.' });
      } else {
        pushToast({
          tone: json.verification.verified ? 'success' : 'warning',
          title: `${json.verification.newStatus}: ${json.verification.message}`,
        });
      }
      await load();
    } finally {
      setVerifying(false);
    }
  }

  if (loading) return <DashboardSkeleton />;

  if (error || !order) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6" />}
        title="Order unavailable"
        description={error || 'This order belongs to another vendor or does not exist.'}
        action={
          <Link href="/vendor/orders" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            Back to orders
          </Link>
        }
      />
    );
  }

  const isPaid = order.status === 'PAID';

  return (
    <div className="space-y-6">
      <Link
        href="/vendor/orders"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to orders
      </Link>

      <PageHeader
        title={`${order.orderReference} · ${order.title}`}
        description={order.description || 'Order status is driven strictly by server-side incoming payment verification'}
        badges={
          <>
            <ExpiryCountdown expiresAt={order.expiresAt} isTerminal={isPaid || order.status === 'EXPIRED'} />
            <StatusBadge status={order.status} />
          </>
        }
        actions={
          <>
            <Button onClick={checkWallet} disabled={verifying} variant={isPaid ? 'outline' : 'primary'} size="sm">
              <ShieldCheck className="h-4 w-4" />
              {verifying ? 'Checking wallet…' : 'Check vendor wallet'}
            </Button>
            {isPaid && (
              <Link
                href={`/receipt/${order.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white"
              >
                <Receipt className="h-4 w-4" />
                Open receipt
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Order &amp; QR request</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4 text-center text-xs">
            {order.metadata?.qrDataUrl && (
              <img
                src={order.metadata.qrDataUrl}
                alt={`QR for ${order.orderReference}`}
                className="h-52 w-52 rounded-2xl border border-[var(--border-subtle)] bg-white p-3"
              />
            )}
            <p className="font-mono text-2xl font-bold">
              {formatMinorString(order.displayAmountMinor, order.displayCurrency, order.displayScale)}
            </p>
            <p className="font-mono text-[var(--text-muted)]">
              Settlement: {formatMinorString(order.settlementAmountMinor, order.settlementAssetCode, order.settlementAssetScale)}
            </p>
            {order.paymentRequests[0] && (
              <CopyButton
                value={
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/pay/${order.paymentRequests[0].token}`
                    : order.paymentRequests[0].paymentUrl
                }
                label="Copy checkout link"
                toastMessage="Checkout link copied."
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Verification evidence &amp; timeline</CardTitle>
            <CardDescription>
              {order.studentUser ? `Customer: ${order.studentUser.fullName}` : 'Customer not linked yet'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {order.incomingPayments[0] && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-1">
                <p className="font-bold">Incoming payment resource</p>
                <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                  {order.incomingPayments[0].openPaymentsResourceId}
                </p>
                <p className="font-mono">
                  Received:{' '}
                  <strong>
                    {formatMinorString(
                      order.incomingPayments[0].receivedAmountMinor,
                      order.incomingPayments[0].assetCode,
                      order.incomingPayments[0].assetScale
                    )}
                  </strong>{' '}
                  / Expected:{' '}
                  {formatMinorString(
                    order.incomingPayments[0].incomingAmountMinor,
                    order.incomingPayments[0].assetCode,
                    order.incomingPayments[0].assetScale
                  )}{' '}
                  · Completed: {String(order.incomingPayments[0].completed)}
                </p>
              </div>
            )}

            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
              {order.verificationLogs.map((l) => (
                <div key={l.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-mono font-bold">{l.step}</p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{l.message}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold">
                    {l.status === 'PASS' && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--verified-text)]" />}
                    {l.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
