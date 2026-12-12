'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Modal } from '@/components/ui/modal';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface EvidenceOrder {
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
  vendor: {
    businessName: string;
    campusLocation: string;
    wallets: Array<{ walletAddress: { paymentPointer: string } }>;
  };
  studentUser: { fullName: string; email: string } | null;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    receivedAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
  }>;
  verificationAttempts: Array<{
    id: string;
    outcome: string;
    vendorMatched: boolean;
    resourceMatched: boolean;
    notPreviouslyConsumed: boolean;
    notExpired: boolean;
    incomingCompleted: boolean;
  }>;
  verificationLogs: Array<{
    id: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
  }>;
}

export function OrderEvidenceModal({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<EvidenceOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    setLoading(true);
    setError(null);
    fetch(`/api/orders/${orderId}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load order evidence.');
          return;
        }
        setOrder(json.order);
      })
      .catch(() => setError('Network error loading order evidence.'))
      .finally(() => setLoading(false));
  }, [orderId]);

  return (
    <Modal
      open={Boolean(orderId)}
      onClose={onClose}
      title={order ? `Order evidence · ${order.orderReference}` : 'Order verification evidence'}
      subtitle="Read-only inspection of independent verification records"
      maxWidthClass="max-w-3xl"
    >
      {loading ? (
        <p className="py-8 text-center text-xs text-[var(--text-muted)]">Loading evidence…</p>
      ) : error ? (
        <p className="py-6 text-center text-xs font-semibold text-[var(--clay-text)]">{error}</p>
      ) : order ? (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <div>
              <p className="font-display text-lg font-bold">{order.title}</p>
              <p className="text-[var(--text-secondary)]">
                {order.vendor.businessName} ({order.vendor.campusLocation})
                {order.studentUser ? ` · Student: ${order.studentUser.fullName}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={order.paymentMode} />
              <StatusBadge status={order.status} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
              <p className="text-[var(--text-muted)]">Campus amount</p>
              <p className="mt-1 font-mono text-base font-bold">
                {formatMinorString(order.displayAmountMinor, order.displayCurrency, order.displayScale)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
              <p className="text-[var(--text-muted)]">Settlement target</p>
              <p className="mt-1 font-mono text-base font-bold">
                {formatMinorString(
                  order.settlementAmountMinor,
                  order.settlementAssetCode,
                  order.settlementAssetScale
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
              <p className="text-[var(--text-muted)]">Vendor wallet</p>
              <p className="mt-1 truncate font-mono text-[11px] font-semibold">
                {order.vendor.wallets[0]?.walletAddress.paymentPointer || '—'}
              </p>
            </div>
          </div>

          {order.incomingPayments[0] && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-1">
              <p className="font-bold">Vendor incoming payment</p>
              <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                {order.incomingPayments[0].openPaymentsResourceId}
              </p>
              <p className="font-mono">
                Received:{' '}
                {formatMinorString(
                  order.incomingPayments[0].receivedAmountMinor,
                  order.incomingPayments[0].assetCode,
                  order.incomingPayments[0].assetScale
                )}{' '}
                · Completed: {String(order.incomingPayments[0].completed)}
              </p>
            </div>
          )}

          {order.verificationAttempts[0] && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                ['Vendor match', order.verificationAttempts[0].vendorMatched],
                ['Resource match', order.verificationAttempts[0].resourceMatched],
                ['Not reused', order.verificationAttempts[0].notPreviouslyConsumed],
                ['Not expired', order.verificationAttempts[0].notExpired],
                ['Completed', order.verificationAttempts[0].incomingCompleted],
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
          )}

          <div className="max-h-48 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-2xl border border-[var(--border-subtle)]">
            {order.verificationLogs.map((l) => (
              <div key={l.id} className="px-4 py-2.5">
                <div className="flex justify-between font-mono font-bold">
                  <span>{l.step}</span>
                  <span>{l.status}</span>
                </div>
                <p className="mt-0.5 text-[var(--text-secondary)]">{l.message}</p>
              </div>
            ))}
          </div>

          {order.status === 'PAID' && (
            <div className="flex justify-end">
              <Link
                href={`/receipt/${order.id}`}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
              >
                Open receipt
              </Link>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
