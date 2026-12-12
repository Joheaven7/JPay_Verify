'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  ShieldCheck,
  SkipBack,
  SkipForward,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/utils';

const STORYBOARD_STEPS = [
  {
    id: 's1',
    key: 'demo.s1' as const,
    title: 'Success: Paid',
    badge: 'PAID',
    tone: 'verified' as const,
    actor: 'Vendor wallet confirms 95.00 ETB',
    detail: 'All 9 verification checks pass. The counter shows PAID and the order is released.',
    icon: CheckCircle2,
  },
  {
    id: 's2',
    key: 'demo.s2' as const,
    title: 'Declined consent',
    badge: 'DECLINED',
    tone: 'clay' as const,
    actor: 'Student selects Decline on wallet page',
    detail: 'No outgoing payment is created. The vendor counter keeps the order unpaid.',
    icon: XCircle,
  },
  {
    id: 's3',
    key: 'demo.s3' as const,
    title: 'Expired quote',
    badge: 'EXPIRED',
    tone: 'amber' as const,
    actor: 'Quote countdown reaches 00:00',
    detail: 'Authorization is blocked automatically. Vendor creates a fresh QR.',
    icon: Clock,
  },
  {
    id: 's4',
    key: 'demo.s4' as const,
    title: 'Duplicate submission',
    badge: '1 ACCEPTED',
    tone: 'verified' as const,
    actor: 'Same idempotency key sent twice',
    detail: 'The first payment settles once; the repeated submission is refused safely.',
    icon: ShieldCheck,
  },
  {
    id: 's5',
    key: 'demo.s5' as const,
    title: 'Network interruption',
    badge: 'NOT CONFIRMED',
    tone: 'clay' as const,
    actor: 'Wallet resource server unreachable',
    detail: 'Status stays Not confirmed. Never defaults to Paid without wallet proof.',
    icon: WifiOff,
  },
];

export function DemoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [hasVideo, setHasVideo] = useState<boolean | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!open) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setPlaying(!reduced);
    setStepIndex(0);
    window.setTimeout(() => closeBtnRef.current?.focus(), 20);

    fetch('/demo/pitch-sequence.mp4', { method: 'HEAD' })
      .then((res) => setHasVideo(res.ok))
      .catch(() => setHasVideo(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (hasVideo === false && e.key === 'ArrowRight') {
        setStepIndex((i) => (i + 1) % STORYBOARD_STEPS.length);
      }
      if (hasVideo === false && e.key === 'ArrowLeft') {
        setStepIndex((i) => (i - 1 + STORYBOARD_STEPS.length) % STORYBOARD_STEPS.length);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, hasVideo]);

  useEffect(() => {
    if (!open || hasVideo !== false || !playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % STORYBOARD_STEPS.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [open, hasVideo, playing]);

  if (!open) return null;

  const current = STORYBOARD_STEPS[stepIndex];
  const StepIcon = current.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('demo.title')}
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--ink)]/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)] shadow-[var(--shadow-lift)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold">{t('demo.title')}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t('trust.strip')}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t('demo.close')}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {hasVideo ? (
          <div className="mt-5">
            <video
              controls
              muted
              playsInline
              poster="/jpay-mark.png"
              className="max-h-[60vh] w-full rounded-2xl bg-[var(--ink)]"
              onError={() => setHasVideo(false)}
            >
              <source src="/demo/pitch-sequence.mp4" type="video/mp4" />
              <track
                kind="captions"
                src="/demo/pitch-sequence.vtt"
                srcLang="en"
                label="English captions"
              />
            </video>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              {t('demo.fallback')}
            </p>

            {/* Animated Stage */}
            <div
              className={cn(
                'rounded-[24px] border p-6 transition-colors duration-200',
                current.tone === 'verified' &&
                  'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]',
                current.tone === 'clay' &&
                  'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]',
                current.tone === 'amber' &&
                  'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs font-bold uppercase tracking-wider">
                  Scenario {stepIndex + 1} of {STORYBOARD_STEPS.length}
                </span>
                <span className="rounded-full border border-current/25 bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs font-bold">
                  {current.badge}
                </span>
              </div>

              <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-surface)] shadow-xs">
                  <StepIcon className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                    {current.title}
                  </h3>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {t(current.key)}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {current.actor} — {current.detail}
                  </p>
                </div>
              </div>
            </div>

            {/* Playback & Scenario Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setStepIndex((i) => (i - 1 + STORYBOARD_STEPS.length) % STORYBOARD_STEPS.length)
                  }
                  aria-label="Previous scenario"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pause storyboard' : 'Play storyboard'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white hover:bg-[var(--verified-hover)] cursor-pointer"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => (i + 1) % STORYBOARD_STEPS.length)}
                  aria-label="Next scenario"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <AlertTriangle className="h-3.5 w-3.5" />
                Use arrow keys or click a scenario below
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-5">
              {STORYBOARD_STEPS.map((step, idx) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex(idx);
                  }}
                  className={cn(
                    'min-h-11 rounded-2xl border p-3 text-left text-xs transition-colors cursor-pointer',
                    idx === stepIndex
                      ? 'border-[var(--verified)] bg-[var(--mint-wash)] font-bold text-[var(--verified-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  <p className="truncate">{step.title}</p>
                  <p className="mt-1 font-mono text-[10px] opacity-75">{step.badge}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
