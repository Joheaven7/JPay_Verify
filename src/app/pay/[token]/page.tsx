'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Lock,
  MapPin,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/i18n/use-t';
import { buildReceiptPdfBlob } from '@/lib/receipt-pdf';
import { formatMinorString } from '@/lib/utils';

interface PaymentRequestPayload {
  id: string;
  token: string;
  expiresAt: string;
  order: {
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
    vendor: {
      id: string;
      businessName: string;
      category: string;
      campusLocation: string;
      status: string;
      settlementLabel: string;
      wallets: Array<{
        walletAddress: {
          paymentPointer: string;
          providerName: string;
          assetCode: string;
        };
      }>;
    };
    incomingPayments: Array<{
      id: string;
      openPaymentsResourceId: string;
      incomingAmountMinor: string;
      receivedAmountMinor: string;
      assetCode: string;
      assetScale: number;
      completed: boolean;
    }>;
    quotes: Array<{
      id: string;
      openPaymentsQuoteId: string;
      debitAmountMinor: string;
      debitAssetCode: string;
      debitAssetScale: number;
      receiveAmountMinor: string;
      receiveAssetCode: string;
      receiveAssetScale: number;
      feeAmountMinor: string | null;
      exchangeRateDisplay: string | null;
      expiresAt: string | null;
      status: string;
      senderWallet: { paymentPointer: string; providerName: string };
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
  };
}

export default function PayCheckoutPage() {
  const params = useParams<{ token: string }>();
  const searchParams = useSearchParams();
  const token = params.token;
  const { t } = useT();
  const { pushToast } = useToast();

  const [data, setData] = useState<PaymentRequestPayload | null>(null);
  const [user, setUser] = useState<{ id: string; role: string; fullName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [senderPointer, setSenderPointer] = useState('');
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [securityTestResult, setSecurityTestResult] = useState<string | null>(null);
  const [processedCallback, setProcessedCallback] = useState(false);

  const loadData = useCallback(async () => {
    const [prRes, meRes] = await Promise.all([
      fetch(`/api/payment-requests/${token}`),
      fetch('/api/auth/me'),
    ]);
    const prJson = await prRes.json();
    const meJson = await meRes.json();
    if (prRes.ok) {
      setData(prJson.paymentRequest);
    }
    setUser(meJson.user ?? null);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const authSessionId = searchParams.get('authSessionId');
    const interactRef = searchParams.get('interact_ref');
    const decision = searchParams.get('decision') as 'APPROVE' | 'DECLINE' | null;

    if (
      data &&
      authSessionId &&
      interactRef &&
      !processedCallback &&
      data.order.status !== 'PAID'
    ) {
      setProcessedCallback(true);
      setBusyStep('Checking vendor wallet confirmation...');
      fetch(`/api/orders/${data.order.id}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `cb_${data.order.id}_${authSessionId}`,
        },
        body: JSON.stringify({
          authSessionId,
          interactRef,
          decision: decision || 'APPROVE',
          paymentRequestToken: token,
        }),
      })
        .then(async (r) => {
          const json = await r.json();
          pushToast({
            tone: r.ok && json.verified ? 'success' : 'error',
            title: json.message || json.error || 'Payment processed.',
            actionHint:
              r.ok && json.verified
                ? 'Your receipt is ready below.'
                : 'Check the status below or ask the vendor before retrying.',
          });
        })
        .then(() => loadData())
        .finally(() => setBusyStep(null));
    }
  }, [data, token, searchParams, processedCallback, loadData, pushToast]);

  async function handleGenerateQuote() {
    if (!data) return;
    setBusyStep('Locking Open Payments quote...');
    try {
      const res = await fetch(`/api/orders/${data.order.id}/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderPaymentPointer: senderPointer, paymentRequestToken: token }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not lock quote.',
          actionHint: 'Check your wallet pointer and try again.',
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'Quote locked.',
          actionHint: 'Review the amounts and countdown, then continue to wallet consent.',
        });
      }
      await loadData();
    } finally {
      setBusyStep(null);
    }
  }

  async function handleAuthorizeWallet() {
    if (!data || !data.order.quotes[0]) return;
    setBusyStep('Opening GNAP wallet consent...');
    try {
      const res = await fetch(`/api/orders/${data.order.id}/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quoteId: data.order.quotes[0].id, paymentRequestToken: token }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not start wallet consent.',
          actionHint: 'Lock a fresh quote if the previous one expired.',
        });
        return;
      }
      const redirectUri = json.authorizationSession?.redirectUri;
      if (redirectUri) {
        window.location.href = redirectUri;
      }
    } finally {
      setBusyStep(null);
    }
  }

  async function handleAttemptUnauthorizedPaid() {
    if (!data) return;
    const res = await fetch(`/api/orders/${data.order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'PAID' }),
    });
    const json = await res.json();
    setSecurityTestResult(`HTTP ${res.status}: ${json.error || 'Blocked'}`);
  }

  async function handleRecheckVerification() {
    if (!data) return;
    setBusyStep('Checking vendor incoming payment...');
    try {
      const res = await fetch(`/api/orders/${data.order.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentRequestToken: token }),
      });
      const json = await res.json();
      pushToast({
        tone: json.verification?.verified ? 'success' : 'info',
        title: json.verification
          ? `${json.verification.outcome}: ${json.verification.message}`
          : json.error || 'Checked vendor wallet.',
        actionHint: json.verification?.verified
          ? 'You can now show the receipt at the counter.'
          : 'Do not hand over goods until Paid appears.',
      });
      await loadData();
    } finally {
      setBusyStep(null);
    }
  }

  if (loading) return <DashboardSkeleton />;

  if (!data) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Payment link not found"
          description={t('pay.missing')}
          action={
            <Link
              href="/student"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              Return to student dashboard
            </Link>
          }
        />
      </div>
    );
  }

  const order = data.order;
  const activeQuote = order.quotes[0];
  const latestAttempt = order.verificationAttempts[0];
  const isPaid = order.status === 'PAID';
  const currentStep = isPaid ? 4 : order.status === 'AUTHORIZATION_REQUIRED' || activeQuote ? 2 : 1;

  const paidDate = order.paidAt ? new Date(order.paidAt) : null;
  const hhmm = paidDate
    ? paidDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : '--:--';
  const vendorWallet =
    order.vendor.wallets[0]?.walletAddress.paymentPointer || 'Not linked';
  const verifiedLine = t('pay.verified', { time: hhmm });

  function downloadPdf() {
    const blob = buildReceiptPdfBlob({
      orderReference: order.orderReference,
      title: order.title,
      vendorName: order.vendor.businessName,
      vendorLocation: order.vendor.campusLocation,
      displayAmount: formatMinorString(order.displayAmountMinor, order.displayCurrency, order.displayScale),
      settlementAmount: formatMinorString(
        order.settlementAmountMinor,
        order.settlementAssetCode,
        order.settlementAssetScale
      ),
      verifiedTimeLine: verifiedLine,
      paidAtFull: paidDate ? paidDate.toLocaleString() : 'Confirmed',
      vendorWalletAddress: vendorWallet,
      incomingPaymentId: order.incomingPayments[0]?.openPaymentsResourceId || 'Verified',
      paymentMode: order.paymentMode,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${order.orderReference}-receipt.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-semibold text-[var(--text-muted)]">
            {order.orderReference}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {order.title}
          </h1>
          {order.description && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">{order.description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExpiryCountdown
            expiresAt={order.expiresAt}
            isTerminal={isPaid || order.status === 'EXPIRED'}
          />
          <StatusBadge status={order.paymentMode} />
          <StatusBadge status={order.status} />
        </div>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          [1, 'Review'],
          [2, 'Quote'],
          [3, 'Consent'],
          [4, 'Verified'],
        ].map(([num, label]) => {
          const stepNum = Number(num);
          const done = isPaid || stepNum < currentStep;
          const active = !isPaid && stepNum === currentStep;
          return (
            <div
              key={label}
              className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                done
                  ? 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                  : active
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--on-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              <span className="font-mono text-[11px] font-bold">
                {done ? '✓' : `0${num}`}
              </span>
              <span className="truncate">{String(label)}</span>
            </div>
          );
        })}
      </div>

      {busyStep && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-[var(--info-border)] bg-[var(--info-soft)] px-4 py-3 text-xs font-semibold text-[var(--info-text)]"
        >
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          <span>{busyStep}</span>
        </div>
      )}

      {/* Vendor & Order Amount Summary */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{order.vendor.businessName}</CardTitle>
              <CardDescription className="mt-1 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {order.vendor.category} · {order.vendor.campusLocation}
              </CardDescription>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-3 py-1 text-xs font-semibold text-[var(--verified-text)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {order.vendor.settlementLabel}
            </span>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              {t('pay.vendorReceives')}
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {formatMinorString(
                order.displayAmountMinor,
                order.displayCurrency,
                order.displayScale
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Settlement target
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--verified-text)]">
              {formatMinorString(
                order.settlementAmountMinor,
                order.settlementAssetCode,
                order.settlementAssetScale
              )}
            </p>
            <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-muted)]">
              {vendorWallet}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Paid Receipt OR Checkout Flow */}
      {isPaid ? (
        <Card className="border-[var(--verified-border)] bg-[var(--mint-wash)]">
          <CardHeader className="border-[var(--verified-border)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src="/jpay-mark.png" alt="JPay Verify" className="h-9 w-9 object-contain" />
                <div>
                  <CardTitle className="text-[var(--verified-text)]">{t('receipt.title')}</CardTitle>
                  <CardDescription className="text-[var(--verified-text)] opacity-90">
                    {verifiedLine}
                  </CardDescription>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton
                  value={order.orderReference}
                  label={t('receipt.copy')}
                  toastMessage={t('receipt.copied')}
                />
                <Button size="sm" variant="outline" onClick={downloadPdf}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t('receipt.download')}
                </Button>
                <Link
                  href={`/receipt/${token}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
                >
                  <Receipt className="h-4 w-4" aria-hidden="true" />
                  {t('receipt.open')}
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-3 rounded-2xl border border-[var(--verified-border)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2">
              <div>
                <p className="text-[var(--text-muted)]">Reference</p>
                <p className="mt-0.5 font-mono font-bold text-[var(--text-primary)]">
                  {order.orderReference}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">{t('pay.walletAddress')}</p>
                <p className="mt-0.5 font-mono font-semibold text-[var(--verified-text)] break-all">
                  {vendorWallet}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--verified-text)]" aria-hidden="true" />
              {t('pay.title')}
            </CardTitle>
            <CardDescription>{t('pay.noClientPaid')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <>
                <p className="text-xs text-[var(--text-secondary)]">Pay as a guest with your wallet payment pointer. A JPay account is optional.</p>
                <div className="space-y-2">
                  <label htmlFor="sender-pointer" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('pay.senderLabel')}
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="sender-pointer"
                      value={senderPointer}
                      onChange={(e) => setSenderPointer(e.target.value)}
                      required={user?.role !== 'STUDENT'}
                      className="min-h-11 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                    />
                    <Button
                      onClick={handleGenerateQuote}
                      disabled={Boolean(busyStep) || order.status === 'EXPIRED' || (user?.role !== 'STUDENT' && !senderPointer.trim())}
                    >
                      {t('pay.getQuote')}
                    </Button>
                  </div>
                </div>

                {activeQuote && (
                  <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[var(--text-primary)]">
                        Quote summary
                      </span>
                      <div className="flex items-center gap-2">
                        {activeQuote.expiresAt && (
                          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                            <span>{t('pay.countdown')}:</span>
                            <ExpiryCountdown
                              expiresAt={activeQuote.expiresAt}
                              isTerminal={order.status === 'EXPIRED'}
                            />
                          </span>
                        )}
                        <StatusBadge status={activeQuote.status} />
                      </div>
                    </div>

                    <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-[var(--text-muted)]">{t('pay.vendorReceives')}</p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--verified-text)]">
                          {formatMinorString(
                            activeQuote.receiveAmountMinor,
                            activeQuote.receiveAssetCode,
                            activeQuote.receiveAssetScale
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">{t('pay.knownCharges')}</p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                          {activeQuote.feeAmountMinor
                            ? formatMinorString(
                                activeQuote.feeAmountMinor,
                                activeQuote.debitAssetCode,
                                activeQuote.debitAssetScale
                              )
                            : '0.00 ' + activeQuote.debitAssetCode}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {activeQuote.exchangeRateDisplay || 'Fixed test rate'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">{t('pay.walletPays')}</p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                          {formatMinorString(
                            activeQuote.debitAmountMinor,
                            activeQuote.debitAssetCode,
                            activeQuote.debitAssetScale
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <Button
                        size="lg"
                        onClick={handleAuthorizeWallet}
                        disabled={Boolean(busyStep) || order.status === 'EXPIRED'}
                      >
                        {t('pay.consent')}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={handleRecheckVerification}
                        disabled={Boolean(busyStep)}
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        {t('pay.recheck')}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('pay.noClientPaid')}
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleAttemptUnauthorizedPaid}
                  >
                    Test client Paid override
                  </Button>
                </div>

                {securityTestResult && (
                  <div
                    role="status"
                    className="rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-4 py-2.5 font-mono text-xs font-semibold text-[var(--clay-text)]"
                  >
                    {securityTestResult}
                  </div>
                )}
            </>
          </CardContent>
        </Card>
      )}

      {/* Verification Evidence */}
      <Card>
        <CardHeader>
          <CardTitle>Verification evidence</CardTitle>
          <CardDescription>Server-side checks recorded for this order</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {latestAttempt && (
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              {[
                ['Vendor match', latestAttempt.vendorMatched],
                ['Resource match', latestAttempt.resourceMatched],
                ['Not reused', latestAttempt.notPreviouslyConsumed],
                ['Not expired', latestAttempt.notExpired],
                ['Completed', latestAttempt.incomingCompleted],
              ].map(([label, ok]) => (
                <div
                  key={String(label)}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 font-semibold ${
                    ok
                      ? 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                      : 'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]'
                  }`}
                >
                  {ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{String(label)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
            {order.verificationLogs.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-[var(--text-primary)]">{log.step}</span>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{log.message}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
