'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Download, Printer, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/i18n/use-t';
import { buildReceiptPdfBlob } from '@/lib/receipt-pdf';
import { formatMinorString } from '@/lib/utils';

interface OrderReceiptDetail {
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
  paidAt: string | null;
  createdAt: string;
  vendor: {
    businessName: string;
    campusLocation: string;
    wallets: Array<{
      isPrimary: boolean;
      walletAddress: {
        paymentPointer: string;
        providerName: string;
      };
    }>;
  };
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    receivedAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
    walletAddress?: { paymentPointer: string } | null;
  }>;
}

export default function ReceiptPage() {
  const params = useParams<{ id: string }>();
  const { t } = useT();
  const { pushToast } = useToast();
  const [order, setOrder] = useState<OrderReceiptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/receipt/${params.id}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'Could not load this receipt.');
          return;
        }
        setOrder(json.order);
      })
      .catch(() => setError('Network error while loading this receipt.'))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <DashboardSkeleton />;

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Receipt unavailable"
          description={error || 'Check that you are signed in to the account that placed or received this order.'}
          action={
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to JPay
            </Link>
          }
        />
      </div>
    );
  }

  const paidDate = order.paidAt ? new Date(order.paidAt) : null;
  const hhmm = paidDate
    ? paidDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : '--:--';
  const verifiedTimeLine = t('pay.verified', { time: hhmm });
  const vendorWalletAddress =
    order.incomingPayments[0]?.walletAddress?.paymentPointer ||
    order.vendor.wallets.find((w) => w.isPrimary)?.walletAddress.paymentPointer ||
    order.vendor.wallets[0]?.walletAddress.paymentPointer ||
    'Not linked';

  const displayAmount = formatMinorString(
    order.displayAmountMinor,
    order.displayCurrency,
    order.displayScale
  );
  const settlementAmount = formatMinorString(
    order.settlementAmountMinor,
    order.settlementAssetCode,
    order.settlementAssetScale
  );

  function handleDownloadPdf() {
    if (!order) return;
    try {
      const blob = buildReceiptPdfBlob({
        orderReference: order.orderReference,
        title: order.title,
        vendorName: order.vendor.businessName,
        vendorLocation: order.vendor.campusLocation,
        displayAmount,
        settlementAmount,
        verifiedTimeLine,
        paidAtFull: paidDate ? paidDate.toLocaleString() : 'Not paid yet',
        vendorWalletAddress,
        incomingPaymentId: order.incomingPayments[0]?.openPaymentsResourceId || 'Pending',
        paymentMode: order.paymentMode,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${order.orderReference}-receipt.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      pushToast({
        title: 'Receipt PDF downloaded.',
        actionHint: 'Keep the file or reference for counter verification.',
        tone: 'success',
      });
    } catch {
      pushToast({
        title: 'Could not generate PDF file.',
        actionHint: 'Use the Print button and choose Save as PDF.',
        tone: 'error',
      });
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            value={order.orderReference}
            label={t('receipt.copy')}
            copiedLabel="Copied"
            toastMessage={t('receipt.copied')}
          />
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t('receipt.print')}
          </Button>
          {order.status === 'PAID' && (
            <Button size="sm" onClick={handleDownloadPdf}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('receipt.download')}
            </Button>
          )}
        </div>
      </div>

      <article className="print-sheet receipt-torn-bottom rounded-t-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 pb-9 shadow-[var(--shadow-soft)] sm:p-8 sm:pb-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-[var(--border-strong)] pb-6">
          <div className="flex items-center gap-3">
            <img src="/jpay-mark.png" alt="JPay Verify" className="h-10 w-10 object-contain" />
            <div>
              <h1 className="font-display text-2xl font-bold">{t('receipt.title')}</h1>
              <p className="text-xs text-[var(--text-muted)]">
                {order.vendor.businessName} · {order.vendor.campusLocation}
              </p>
            </div>
          </div>
          <StatusBadge status={order.status} />
        </div>

        {order.status === 'PAID' ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[var(--verified-border)] bg-[var(--mint-wash)] p-4 text-[var(--verified-text)]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">{verifiedTimeLine}</p>
              <p className="mt-0.5 font-mono text-xs break-all">
                {t('pay.walletAddress')}: {vendorWalletAddress}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] p-4 text-xs font-semibold text-[var(--clay-text)]">
            This order is not Paid ({order.status}). Do not release goods from this page.
          </div>
        )}

        <dl className="mt-6 divide-y divide-[var(--border-subtle)] text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">Reference</dt>
            <dd className="font-mono font-bold text-[var(--text-primary)]">{order.orderReference}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">Order item</dt>
            <dd className="font-semibold text-[var(--text-primary)]">{order.title}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">Campus amount</dt>
            <dd className="font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {displayAmount}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">Test settlement</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--verified-text)]">
              {settlementAmount}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">Confirmed time</dt>
            <dd className="font-mono text-xs text-[var(--text-primary)]">
              {paidDate ? paidDate.toLocaleString() : 'Pending'}
            </dd>
          </div>
          <div className="py-3.5">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">{t('pay.walletAddress')}</dt>
            <dd className="mt-1 font-mono text-xs text-[var(--text-secondary)] break-all">
              {vendorWalletAddress}
            </dd>
          </div>
          {order.incomingPayments[0] && (
            <div className="py-3.5">
              <dt className="text-xs font-semibold text-[var(--text-muted)]">
                Vendor incoming payment resource
              </dt>
              <dd className="mt-1 font-mono text-xs text-[var(--text-secondary)] break-all">
                {order.incomingPayments[0].openPaymentsResourceId}
              </dd>
            </div>
          )}
        </dl>

        <p className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-center font-mono text-[11px] text-[var(--text-muted)]">
          {t('trust.strip')} · {order.paymentMode}
        </p>
      </article>
    </div>
  );
}
