'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Play,
  Receipt,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PipelineNode, ProtocolPipeline } from '@/components/ui/protocol-pipeline';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

const PITCH_SCENARIOS = [
  {
    id: 'SUCCESS',
    title: '1. Successful payment',
    expected: 'PAID',
    summary: 'Full Open Payments flow plus vendor wallet confirmation.',
  },
  {
    id: 'DECLINED',
    title: '2. Student declines consent',
    expected: 'DECLINED',
    summary: 'Student rejects GNAP consent; order stays unpaid.',
  },
  {
    id: 'EXPIRED_QUOTE',
    title: '3. Expired quote',
    expected: 'EXPIRED',
    summary: 'Quote countdown ends before authorization.',
  },
  {
    id: 'DUPLICATE_SUBMISSION',
    title: '4. Duplicate submission',
    expected: '1 accepted',
    summary: 'Idempotency key keeps one payment and refuses the repeat.',
  },
  {
    id: 'NETWORK_INTERRUPTION',
    title: '5. Network interruption',
    expected: 'NOT_CONFIRMED',
    summary: 'Vendor resource unreachable; status never defaults to Paid.',
  },
] as const;

const OTHER_SCENARIOS = [
  {
    id: 'WRONG_VENDOR',
    title: '6. Wrong vendor wallet',
    expected: 'FAILED',
    summary: 'Incoming payment wallet does not match the order merchant.',
  },
  {
    id: 'WRONG_AMOUNT',
    title: '7. Incorrect amount',
    expected: 'FAILED',
    summary: 'Settled amount differs from expected order amount.',
  },
  {
    id: 'PARTIAL',
    title: '8. Partial payment',
    expected: 'PARTIAL',
    summary: 'Only part of the amount arrived; order is held.',
  },
  {
    id: 'PENDING_DELAYED',
    title: '9. Delayed incoming payment',
    expected: 'PAYMENT_PENDING',
    summary: 'Outgoing sent, vendor incoming payment still incomplete.',
  },
  {
    id: 'FAILED',
    title: '10. Settlement failure',
    expected: 'FAILED',
    summary: 'Outgoing payment fails on sender FSP.',
  },
] as const;

interface ScenarioResult {
  scenario: string;
  simulated: boolean;
  notice: string;
  order: {
    id: string;
    orderReference: string;
    status: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    settlementAmountMinor: string;
    settlementAssetCode: string;
    settlementAssetScale: number;
    vendor: { businessName: string };
    verificationAttempts: Array<{
      outcome: string;
      vendorMatched: boolean;
      resourceMatched: boolean;
      notPreviouslyConsumed: boolean;
      notExpired: boolean;
      incomingCompleted: boolean;
      observedAmountMinor: string;
      expectedAmountMinor: string;
    }>;
  };
  timeline: Array<{
    stage: string;
    status: 'PASS' | 'FAIL' | 'INFO' | 'WARN';
    detail: string;
    timestamp: string;
  }>;
}

export default function DemoCenterPage() {
  const { pushToast } = useToast();
  const [selectedScenario, setSelectedScenario] = useState<string>('SUCCESS');
  const [amountDecimal, setAmountDecimal] = useState('95.00');
  const [running, setRunning] = useState(false);
  const [runningPitchAll, setRunningPitchAll] = useState(false);
  const [pitchRuns, setPitchRuns] = useState<Record<string, ScenarioResult>>({});
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [health, setHealth] = useState<{
    activePaymentMode?: string;
    database?: { healthy: boolean; message: string };
  } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});
  }, []);

  const pipelineNodes: PipelineNode[] = useMemo(() => {
    if (running) {
      return [
        { label: 'Student', sublabel: 'QR scanned', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP consent', sublabel: 'Running…', state: 'active' },
        { label: 'Outgoing', sublabel: 'Pending', state: 'idle' },
        { label: 'Incoming', sublabel: 'Pending', state: 'idle' },
        { label: 'Verification', sublabel: 'Gate', state: 'idle' },
        { label: 'Vendor order', sublabel: 'Waiting', state: 'idle' },
      ];
    }
    if (!result) {
      return [
        { label: 'Student', sublabel: 'Wallet ready', state: 'idle' },
        { label: 'Quote', sublabel: 'OP quote', state: 'idle' },
        { label: 'GNAP consent', sublabel: 'RFC 9635', state: 'idle' },
        { label: 'Outgoing', sublabel: 'Sender FSP', state: 'idle' },
        { label: 'Incoming', sublabel: 'Vendor FSP', state: 'idle' },
        { label: 'Verification', sublabel: '9 checks', state: 'idle' },
        { label: 'Vendor order', sublabel: 'Final state', state: 'idle' },
      ];
    }

    const st = result.order.status;
    if (st === 'PAID') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP consent', sublabel: 'Approved', state: 'pass' },
        { label: 'Outgoing', sublabel: 'Submitted', state: 'pass' },
        { label: 'Incoming', sublabel: 'Completed', state: 'pass' },
        { label: 'Verification', sublabel: 'Passed', state: 'pass' },
        { label: 'Vendor order', sublabel: 'PAID', state: 'pass' },
      ];
    }
    if (st === 'DECLINED') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP consent', sublabel: 'Declined', state: 'fail' },
        { label: 'Outgoing', sublabel: 'Not sent', state: 'idle' },
        { label: 'Incoming', sublabel: 'Unpaid', state: 'idle' },
        { label: 'Verification', sublabel: 'Blocked', state: 'fail' },
        { label: 'Vendor order', sublabel: 'DECLINED', state: 'fail' },
      ];
    }
    if (st === 'EXPIRED') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Expired', state: 'fail' },
        { label: 'GNAP consent', sublabel: 'Blocked', state: 'idle' },
        { label: 'Outgoing', sublabel: 'Blocked', state: 'idle' },
        { label: 'Incoming', sublabel: 'Unpaid', state: 'idle' },
        { label: 'Verification', sublabel: 'Expired', state: 'fail' },
        { label: 'Vendor order', sublabel: 'EXPIRED', state: 'warn' },
      ];
    }
    if (st === 'NOT_CONFIRMED' || st === 'PAYMENT_PENDING' || st === 'PARTIAL') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP consent', sublabel: 'Approved', state: 'pass' },
        { label: 'Outgoing', sublabel: 'Submitted', state: 'pass' },
        { label: 'Incoming', sublabel: st, state: 'warn' },
        { label: 'Verification', sublabel: 'Held', state: 'warn' },
        { label: 'Vendor order', sublabel: st, state: 'warn' },
      ];
    }
    return [
      { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
      { label: 'Quote', sublabel: 'Locked', state: 'pass' },
      { label: 'GNAP consent', sublabel: 'Approved', state: 'pass' },
      { label: 'Outgoing', sublabel: 'Processed', state: 'warn' },
      { label: 'Incoming', sublabel: 'Mismatch', state: 'fail' },
      { label: 'Verification', sublabel: 'Rejected', state: 'fail' },
      { label: 'Vendor order', sublabel: st, state: 'fail' },
    ];
  }, [result, running]);

  async function executeScenario(scenarioId: string): Promise<ScenarioResult | null> {
    setSelectedScenario(scenarioId);
    setRunning(true);
    try {
      const res = await fetch('/api/demo/run-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: scenarioId,
          amountDecimal,
          title: 'Campus Cafeteria Demo Order',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not run scenario.',
          actionHint: 'Check admin session and database connection.',
        });
        return null;
      }
      setResult(json);
      return json;
    } finally {
      setRunning(false);
    }
  }

  async function runAllPitch5() {
    setRunningPitchAll(true);
    setPitchRuns({});
    for (const sc of PITCH_SCENARIOS) {
      const out = await executeScenario(sc.id);
      if (out) {
        setPitchRuns((prev) => ({ ...prev, [sc.id]: out }));
      }
    }
    setRunningPitchAll(false);
    pushToast({
      tone: 'success',
      title: 'Pitch sequence complete (5 scenarios).',
      actionHint: 'Click any scenario on the left to inspect its verification evidence.',
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--ink)] text-[var(--seal-gold)]">
            <FlaskConical className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Demo lab
            </h1>
            <p className="text-xs text-[var(--text-muted)] sm:text-sm">
              Admin-only protocol runner against PostgreSQL and the verification engine
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={health?.activePaymentMode || 'SIMULATION'} />
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
            DB: {health?.database?.healthy ? 'Connected' : 'Checking…'}
          </span>
        </div>
      </section>

      {/* Pipeline */}
      <Card>
        <CardHeader>
          <CardTitle>Verification pipeline</CardTitle>
          <CardDescription>
            Each stage reflects live execution. Goods release only if step 06 confirms the vendor wallet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProtocolPipeline nodes={pipelineNodes} />
        </CardContent>
      </Card>

      {/* Left Scenarios (Pitch 5 + Other 5) & Right Evidence Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          {/* Pitch Sequence Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Pitch sequence (5 scenarios)</CardTitle>
                  <CardDescription>Run all 5 core scenarios in order</CardDescription>
                </div>
                <Button
                  onClick={runAllPitch5}
                  disabled={running || runningPitchAll}
                  size="sm"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {runningPitchAll ? 'Running 5…' : 'Run all 5'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
                <label htmlFor="demo-amount" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Test amount (ETB)
                </label>
                <input
                  id="demo-amount"
                  value={amountDecimal}
                  onChange={(e) => setAmountDecimal(e.target.value)}
                  className="w-28 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-right font-mono text-xs font-bold focus:border-[var(--verified)] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {PITCH_SCENARIOS.map((sc) => {
                  const ran = pitchRuns[sc.id];
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={running || runningPitchAll}
                      onClick={() => (ran ? setResult(ran) : executeScenario(sc.id))}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                        selectedScenario === sc.id
                          ? 'border-[var(--verified)] bg-[var(--mint-wash)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--text-primary)]">{sc.title}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sc.summary}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {ran ? (
                          <StatusBadge status={ran.order.status} />
                        ) : (
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                            {sc.expected}
                          </span>
                        )}
                        <Play className="h-3.5 w-3.5 text-[var(--verified-text)]" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Other 5 Scenarios */}
          <Card>
            <CardHeader>
              <CardTitle>Additional verification scenarios</CardTitle>
              <CardDescription>Mismatch, partial, delayed, and settlement failure checks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {OTHER_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  disabled={running || runningPitchAll}
                  onClick={() => executeScenario(sc.id)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selectedScenario === sc.id
                      ? 'border-[var(--verified)] bg-[var(--mint-wash)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--text-primary)]">{sc.title}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sc.summary}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                      {sc.expected}
                    </span>
                    <Play className="h-3.5 w-3.5 text-[var(--verified-text)]" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right: Evidence Panel */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Verification evidence</CardTitle>
                <CardDescription>
                  {result
                    ? `${result.order.orderReference} · ${result.order.vendor.businessName}`
                    : 'Run a scenario on the left to inspect its verification evidence'}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {result && <StatusBadge status={result.order.status} />}
                {result?.order.status === 'PAID' && (
                  <Link
                    href={`/receipt/${result.order.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-3 text-xs font-bold text-[var(--verified-text)]"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Receipt
                  </Link>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {running && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--info-border)] bg-[var(--info-soft)] px-4 py-3 text-xs font-semibold text-[var(--info-text)]">
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                Running scenario against PostgreSQL and verification engine…
              </div>
            )}

            {!result && !running && (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-10 text-center text-xs text-[var(--text-muted)]">
                Click <strong>Run all 5</strong> or select any scenario on the left to inspect its protocol timeline and verification checks.
              </div>
            )}

            {result && (
              <>
                <div className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-xs font-medium text-[var(--amber-text)]">
                  {result.notice}
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                    <p className="text-[var(--text-muted)]">Order reference</p>
                    <p className="mt-0.5 font-mono font-bold text-[var(--text-primary)]">
                      {result.order.orderReference}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                    <p className="text-[var(--text-muted)]">Campus display</p>
                    <p className="mt-0.5 font-mono font-bold tabular-nums">
                      {formatMinorString(
                        result.order.displayAmountMinor,
                        result.order.displayCurrency,
                        result.order.displayScale
                      )}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                    <p className="text-[var(--text-muted)]">Test settlement</p>
                    <p className="mt-0.5 font-mono font-bold tabular-nums text-[var(--verified-text)]">
                      {formatMinorString(
                        result.order.settlementAmountMinor,
                        result.order.settlementAssetCode,
                        result.order.settlementAssetScale
                      )}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Protocol timeline
                  </h4>
                  {result.timeline.map((step, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs"
                    >
                      {step.status === 'PASS' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--verified-text)]" />
                      ) : step.status === 'FAIL' ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--clay-text)]" />
                      ) : step.status === 'WARN' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--amber-text)]" />
                      ) : (
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info-text)]" />
                      )}
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{step.stage}</p>
                        <p className="mt-0.5 text-[var(--text-secondary)] break-all">{step.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {result.order.verificationAttempts[0] && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Verification attempt ({result.order.verificationAttempts[0].outcome})
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                      {[
                        ['Vendor match', result.order.verificationAttempts[0].vendorMatched],
                        ['Resource match', result.order.verificationAttempts[0].resourceMatched],
                        ['Not reused', result.order.verificationAttempts[0].notPreviouslyConsumed],
                        ['Not expired', result.order.verificationAttempts[0].notExpired],
                        ['Completed', result.order.verificationAttempts[0].incomingCompleted],
                      ].map(([lbl, pass]) => (
                        <div
                          key={String(lbl)}
                          className={`rounded-xl border px-2.5 py-2 text-center font-bold ${
                            pass
                              ? 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                              : 'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]'
                          }`}
                        >
                          {String(lbl)}: {pass ? 'PASS' : 'FAIL'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
