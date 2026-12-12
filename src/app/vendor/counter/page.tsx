'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Plus,
  Smartphone,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useT } from '@/i18n/use-t';
import { formatMinorString } from '@/lib/utils';

interface CounterOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayScale: number;
  displayCurrency: string;
  status: string;
  paidAt: string | null;
  expiresAt: string;
  metadata?: { qrDataUrl?: string };
  paymentRequests: Array<{ token: string }>;
}

export default function VendorCounterPage() {
  const { t } = useT();
  const [amount, setAmount] = useState('95.00');
  const [order, setOrder] = useState<CounterOrder | null>(null);
  const [paymentMode, setPaymentMode] = useState('SIMULATION');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const [vibrate, setVibrate] = useState(false);
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const lastCelebratedId = useRef<string | null>(null);

  const loadCurrent = useCallback(async () => {
    try {
      const res = await fetch('/api/vendor/dashboard');
      const data = await res.json();
      if (res.ok) {
        setOrder(data.orders?.[0] ?? null);
        if (data.activePaymentMode) setPaymentMode(data.activePaymentMode);
      }
    } catch {
      // keep existing display during transient network poll
    }
  }, []);

  useEffect(() => {
    loadCurrent();
    const interval = window.setInterval(loadCurrent, 4000);
    return () => {
      window.clearInterval(interval);
      wakeLock.current?.release().catch(() => {});
    };
  }, [loadCurrent]);

  async function toggleWake() {
    if (wakeEnabled) {
      await wakeLock.current?.release().catch(() => {});
      wakeLock.current = null;
      setWakeEnabled(false);
      return;
    }
    try {
      wakeLock.current = await navigator.wakeLock.request('screen');
      setWakeEnabled(true);
    } catch {
      setError('Screen wake lock is not available in this browser.');
    }
  }

  async function createOrder() {
    setCreating(true);
    setError(null);
    try {
      const dashboard = await fetch('/api/vendor/dashboard').then((r) => r.json());
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `counter_${Date.now()}`,
        },
        body: JSON.stringify({
          vendorId: dashboard.vendor?.id,
          title: 'Counter order',
          amountDecimal: amount,
          displayCurrency: 'ETB',
          expiryMinutes: 15,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create the order. Check the amount and try again.');
      } else {
        await loadCurrent();
      }
    } catch {
      setError('Network error while creating order.');
    } finally {
      setCreating(false);
    }
  }

  const status = order?.status || '';
  const isPaid = status === 'PAID';
  const isPending = ['PAYMENT_PENDING', 'PROCESSING', 'AUTHORIZED', 'AUTHORIZATION_REQUIRED'].includes(
    status
  );
  const isAwaiting = status === 'AWAITING_PAYMENT' || status === 'CREATED';
  const isHold = Boolean(order) && !isPaid && !isPending && !isAwaiting;

  useEffect(() => {
    if (!order || !isPaid) return;
    if (lastCelebratedId.current === order.id) return;
    lastCelebratedId.current = order.id;

    if (sound) {
      try {
        const context = new AudioContext();
        const oscillator = context.createOscillator();
        oscillator.frequency.value = 880;
        oscillator.connect(context.destination);
        oscillator.start();
        window.setTimeout(() => {
          oscillator.stop();
          context.close().catch(() => {});
        }, 180);
      } catch {
        // audio blocked
      }
    }
    if (vibrate && 'vibrate' in navigator) {
      navigator.vibrate([150, 70, 150]);
    }
  }, [order, isPaid, sound, vibrate]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Distraction-Free Header */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/vendor"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t('counter.exit')}
            </Link>
            <span className="hidden text-xs font-semibold text-[var(--text-muted)] md:inline">
              {t('trust.strip')} · <span className="font-mono">{paymentMode}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSound((v) => !v)}
              aria-pressed={sound}
              aria-label={t('counter.sound')}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold cursor-pointer ${
                sound
                  ? 'border-[var(--verified)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                  : 'border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">{t('counter.sound')}</span>
            </button>
            <button
              type="button"
              onClick={() => setVibrate((v) => !v)}
              aria-pressed={vibrate}
              aria-label={t('counter.vibrate')}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold cursor-pointer ${
                vibrate
                  ? 'border-[var(--verified)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                  : 'border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden sm:inline">{t('counter.vibrate')}</span>
            </button>
            <button
              type="button"
              onClick={toggleWake}
              aria-pressed={wakeEnabled}
              className={`min-h-11 rounded-full border px-4 text-xs font-semibold cursor-pointer ${
                wakeEnabled
                  ? 'border-[var(--verified)] bg-[var(--mint-wash)] text-[var(--verified-text)]'
                  : 'border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              {wakeEnabled ? 'Screen stays on' : t('counter.wake')}
            </button>
            <ThemeToggle compact />
          </div>
        </div>
        <p className="mt-2 text-center font-mono text-[11px] font-semibold text-[var(--text-muted)] md:hidden">
          {t('trust.strip')} · {paymentMode}
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-5 py-3 text-sm font-bold text-[var(--clay-text)]"
          >
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
          {/* Big Amount & New Order Panel */}
          <section className="flex flex-col justify-between rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-soft)]">
            <div>
              <label htmlFor="counter-amount" className="text-sm font-bold text-[var(--text-secondary)]">
                Order amount (ETB)
              </label>
              <input
                id="counter-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                className="mt-3 min-h-24 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-5 font-mono text-5xl font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none sm:text-6xl"
              />
            </div>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={createOrder}
                disabled={creating}
                className="flex min-h-16 w-full items-center justify-center gap-2.5 rounded-full bg-[var(--verified)] text-xl font-bold text-white hover:bg-[var(--verified-hover)] disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-6 w-6" aria-hidden="true" />
                {creating ? 'Creating…' : t('counter.new')}
              </button>
              {order && (
                <p className="text-center font-mono text-xs text-[var(--text-muted)]">
                  Current reference: {order.orderReference}
                </p>
              )}
            </div>
          </section>

          {/* Huge 1-Metre Readable Status & QR Area */}
          <section
            className={`flex min-h-[540px] flex-col items-center justify-center rounded-[28px] border p-8 text-center shadow-[var(--shadow-lift)] ${
              isPaid
                ? 'border-[var(--verified)] bg-[var(--verified)] text-white'
                : isHold
                ? 'border-[var(--clay-solid)] bg-[var(--clay-solid)] text-white'
                : isPending
                ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            {order && (
              <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
                <span className="font-mono text-3xl font-bold tabular-nums sm:text-5xl">
                  {formatMinorString(
                    order.displayAmountMinor,
                    order.displayCurrency,
                    order.displayScale
                  )}
                </span>
                <ExpiryCountdown
                  expiresAt={order.expiresAt}
                  isTerminal={isPaid || status === 'EXPIRED'}
                  className={isPaid || isHold ? 'bg-white text-[var(--ink)] border-transparent' : ''}
                />
              </div>
            )}

            {isPaid ? (
              <div className="space-y-4">
                <CheckCircle2 className="mx-auto h-20 w-20" aria-hidden="true" />
                <p className="font-display text-6xl font-black tracking-tight sm:text-8xl">
                  PAID
                </p>
                <p className="text-2xl font-bold sm:text-4xl">{t('counter.release')}</p>
                {order?.paidAt && (
                  <p className="font-mono text-sm opacity-90">
                    Verified at{' '}
                    {new Date(order.paidAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    })}
                  </p>
                )}
              </div>
            ) : isHold ? (
              <div className="space-y-4">
                <XCircle className="mx-auto h-20 w-20" aria-hidden="true" />
                <p className="font-display text-5xl font-black tracking-tight sm:text-7xl">
                  {status === 'NOT_CONFIRMED' ? 'NOT CONFIRMED' : 'NOT PAID'}
                </p>
                <p className="text-2xl font-bold sm:text-4xl">{t('counter.hold')}</p>
                <p className="font-mono text-sm opacity-90">{status}</p>
              </div>
            ) : isPending && order ? (
              <div className="space-y-5">
                <Clock className="mx-auto h-16 w-16" aria-hidden="true" />
                <p className="font-display text-5xl font-black sm:text-6xl">
                  PAYMENT PENDING
                </p>
                <p className="text-xl font-bold sm:text-2xl">{t('counter.hold')}</p>
                {order.metadata?.qrDataUrl && (
                  <img
                    src={order.metadata.qrDataUrl}
                    alt="Payment QR"
                    className="mx-auto h-52 w-52 rounded-2xl bg-white p-3"
                  />
                )}
              </div>
            ) : order ? (
              <div className="space-y-5">
                {order.metadata?.qrDataUrl && (
                  <img
                    src={order.metadata.qrDataUrl}
                    alt="Payment QR"
                    className="mx-auto h-72 w-72 rounded-3xl border border-[var(--border-subtle)] bg-white p-4"
                  />
                )}
                <p className="font-display text-3xl font-bold sm:text-4xl">
                  Scan to pay · Wait for Paid
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="font-display text-3xl font-bold sm:text-4xl">
                  Tap New order to show a QR
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
