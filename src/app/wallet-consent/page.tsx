'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck, Wallet, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { useT } from '@/i18n/use-t';
import { formatMinorString } from '@/lib/utils';

function WalletConsentInner() {
  const sp = useSearchParams();
  const { t } = useT();
  const wallet = sp.get('wallet') || '$cloud-nine-wallet-backend/accounts/gfranklin';
  const amount = sp.get('amount') || '0';
  const asset = sp.get('asset') || 'USD';
  const scale = Number(sp.get('scale') || '2');
  const callback = sp.get('callback') || '/student';
  const scenario = sp.get('scenario') || 'SUCCESS';
  const [submitting, setSubmitting] = useState<'APPROVE' | 'DECLINE' | null>(null);

  function handleDecision(decision: 'APPROVE' | 'DECLINE') {
    setSubmitting(decision);
    let target: URL;
    try {
      target = new URL(callback, window.location.origin);
    } catch {
      setSubmitting(null);
      return;
    }
    if (
      target.origin !== window.location.origin ||
      target.pathname !== '/api/payments/gnap/callback'
    ) {
      setSubmitting(null);
      return;
    }
    target.searchParams.set(
      'interact_ref',
      decision === 'APPROVE' ? `sim_ref_${Date.now()}` : 'DECLINED'
    );
    target.searchParams.set('result', decision);
    window.location.href = target.toString();
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Card className="overflow-hidden">
        <div className="bg-[var(--ink)] px-6 py-5 text-[var(--on-ink)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
                <Wallet className="h-5 w-5 text-[var(--seal-gold)]" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-base font-bold">Cloud Nine Wallet</p>
                <p className="text-xs text-[var(--on-ink-muted)]">GNAP Interactive Consent (RFC 9635)</p>
              </div>
            </div>
            <span className="rounded-full bg-[var(--seal-gold)] px-3 py-1 font-mono text-[10px] font-bold text-[var(--ink)]">
              SIMULATION
            </span>
          </div>
        </div>

        <CardHeader>
          <div className="flex items-center gap-3">
            <img src="/jpay-mark.png" alt="JPay Verify" className="h-8 w-8 object-contain" />
            <div>
              <CardTitle>{t('consent.title')}</CardTitle>
              <CardDescription>{t('consent.subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] p-3.5 text-[var(--amber-text)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              In real test-network mode, this step happens on the wallet&apos;s own Authorization Server. JPay Verify never asks for your PIN.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="font-semibold text-[var(--text-secondary)]">
                {t('consent.maxDebit')}
              </span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatMinorString(amount, asset, scale)}
              </span>
            </div>

            <div>
              <p className="font-semibold text-[var(--text-muted)]">{t('consent.sourceWallet')}</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)] break-all">
                {wallet}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-[var(--text-secondary)]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
                <span className="font-mono text-[11px]">outgoing-payment: create, read (single quote)</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-[var(--text-secondary)]">
                <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Order stays unpaid until vendor wallet confirms</span>
              </div>
            </div>

            {scenario !== 'SUCCESS' && (
              <div className="rounded-xl bg-[var(--amber-soft)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--amber-text)]">
                Scenario: {scenario}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button
              variant="outline"
              size="lg"
              disabled={submitting !== null}
              onClick={() => handleDecision('DECLINE')}
              className="border-[var(--clay-border)] text-[var(--clay-text)] hover:bg-[var(--clay-soft)]"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              {submitting === 'DECLINE' ? t('auth.working') : t('consent.decline')}
            </Button>
            <Button
              size="lg"
              disabled={submitting !== null}
              onClick={() => handleDecision('APPROVE')}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {submitting === 'APPROVE' ? t('auth.working') : t('consent.approve')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function WalletConsentPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <WalletConsentInner />
    </Suspense>
  );
}
