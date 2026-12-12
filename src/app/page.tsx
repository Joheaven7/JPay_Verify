'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  LockKeyhole,
  Menu,
  Play,
  QrCode,
  ShieldCheck,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { useT } from '@/i18n/use-t';
import { homeFor } from '@/lib/access';
import type { SessionRole } from '@/lib/session';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { PhotoSlot } from '@/components/ui/photo-slot';
import { DemoModal } from '@/components/demo-modal';

const PHOTOS = [
  { file: 'jimma-campus.jpg', key: 'why.photo' as const },
  { file: 'cafeteria-counter.jpg', key: 'why.cafeteria' as const },
  { file: 'vendor-phone.jpg', key: 'why.phone' as const },
  { file: 'students-scanning.jpg', key: 'why.scan' as const },
];

function PhoneScreen({ step, t }: { step: number; t: ReturnType<typeof useT>['t'] }) {
  return (
    <div className="flex h-full min-h-[420px] flex-col justify-between rounded-[30px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]">
      <div>
        <div className="mx-auto h-1 w-14 rounded-full bg-[var(--border-strong)]" />
        <div className="mt-4 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
          <span>JPay Verify</span>
          <span className="font-mono">0{step + 1}/04</span>
        </div>
      </div>

      {step === 0 && (
        <div className="my-auto flex flex-col items-center py-6 text-center">
          <div className="grid h-36 w-36 place-items-center rounded-3xl border-2 border-dashed border-[var(--verified)] bg-[var(--mint-wash)] text-[var(--verified-text)]">
            <Camera className="h-14 w-14" aria-hidden="true" />
          </div>
          <p className="mt-5 font-display text-lg font-bold">{t('phone.s1.title')}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t('phone.s1.body')}</p>
        </div>
      )}

      {step === 1 && (
        <div className="my-auto space-y-4 py-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('phone.s2.title')}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--amber-text)]">
              <Clock className="h-3 w-3" /> 04:42
            </span>
          </div>
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">{t('pay.vendorReceives')}</span>
              <span className="font-mono font-bold">95.00 ETB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">{t('pay.knownCharges')}</span>
              <span className="font-mono">0.00 ETB</span>
            </div>
            <div className="border-t border-[var(--border-subtle)] pt-2 flex justify-between font-bold">
              <span>{t('pay.walletPays')}</span>
              <span className="font-mono text-[var(--verified-text)]">0.76 USD (test)</span>
            </div>
          </div>
          <div className="rounded-full bg-[var(--verified)] py-2.5 text-center text-xs font-bold text-white">
            {t('pay.consent')}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="my-auto space-y-4 py-4 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--mint-wash)] text-[var(--verified-text)]">
            <LockKeyhole className="h-8 w-8" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-lg font-bold">{t('consent.title')}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Cloud Nine Wallet · RFC 9635
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-mono text-xs">
            Max debit: 0.76 USD (test)
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-bold">
            <div className="rounded-full border border-[var(--clay-border)] bg-[var(--clay-soft)] py-2 text-[var(--clay-text)]">
              {t('consent.decline')}
            </div>
            <div className="rounded-full bg-[var(--verified)] py-2 text-white">
              {t('consent.approve')}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="my-auto space-y-4 py-4 text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border-4 border-[var(--verified)] bg-[var(--mint-wash)] text-[var(--verified-text)]">
            <Check className="h-10 w-10" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-2xl font-black text-[var(--verified-text)]">
              {t('hero.paid')}
            </p>
            <p className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
              {t('pay.verified', { time: '14:22' })}
            </p>
            <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)] break-all">
              $happy-life-bank-backend/accounts/ju-cafeteria
            </p>
          </div>
        </div>
      )}

      <p className="text-center font-mono text-[10px] text-[var(--text-muted)]">
        {t('trust.strip')}
      </p>
    </div>
  );
}

export default function HomePage() {
  const { t } = useT();
  const [gate, setGate] = useState<'waiting' | 'screenshot' | 'wallet'>('waiting');
  const [phoneStep, setPhoneStep] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userRole, setUserRole] = useState<SessionRole | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUserRole(d.user?.role ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);

    if (mq.matches) {
      setGate('wallet');
      return () => mq.removeEventListener('change', onChange);
    }

    const timer = window.setTimeout(() => setGate('wallet'), 1100);
    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const step = Number((entry.target as HTMLElement).dataset.step);
          if (!Number.isNaN(step)) setPhoneStep(step);
        }
      },
      { rootMargin: '-35% 0px -35% 0px', threshold: 0.15 }
    );
    document.querySelectorAll('[data-step]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [reducedMotion]);

  const dashboardHref = userRole ? homeFor(userRole) : null;

  return (
    <main className="bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky glass navbar */}
      <nav
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-canvas)_88%,transparent)] px-4 backdrop-blur-xl"
        aria-label="Primary navigation"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3">
          <Link href="/" aria-label="JPay Verify home" className="flex items-center gap-2.5 shrink-0">
            <img src="/jpay-mark.png" alt="" className="h-9 w-9 object-contain" />
            <span className="font-display text-lg font-bold tracking-tight">JPay Verify</span>
          </Link>

          <div className="hidden items-center gap-5 lg:flex">
            {(['why', 'how', 'promise', 'roadmap', 'team'] as const).map((anchor) => (
              <a
                key={anchor}
                href={`#${anchor}`}
                className="min-h-11 content-center text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--verified-text)]"
              >
                {t(`nav.${anchor}`)}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <LanguageSwitcher />
            <ThemeToggle compact />
            {dashboardHref ? (
              <Link
                href={dashboardHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-sm font-bold text-white hover:bg-[var(--verified-hover)]"
              >
                {t('nav.openDashboard')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-sm font-bold text-white hover:bg-[var(--verified-hover)]"
                >
                  {t('nav.createAccount')}
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('nav.menu')}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] sm:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </nav>

      {/* Mobile Nav Overlay */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--ink)] p-5 text-[var(--on-ink)]"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold">JPay Verify</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t('nav.close')}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-8 flex flex-col gap-4 text-xl font-bold">
              {(['why', 'how', 'promise', 'roadmap', 'team'] as const).map((anchor) => (
                <a
                  key={anchor}
                  href={`#${anchor}`}
                  onClick={() => setMenuOpen(false)}
                  className="min-h-11 content-center"
                >
                  {t(`nav.${anchor}`)}
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-4 border-t border-white/15 pt-5">
            <div className="flex items-center justify-between gap-2">
              <LanguageSwitcher />
              <ThemeToggle compact />
            </div>
            {dashboardHref ? (
              <Link
                href={dashboardHref}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--verified)] text-sm font-bold text-white"
              >
                {t('nav.openDashboard')}
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center justify-center rounded-full border border-white/25 text-sm font-bold"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center justify-center rounded-full bg-[var(--verified)] text-sm font-bold text-white"
                >
                  {t('nav.createAccount')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:pb-24 lg:pt-20">
        <div>
          <p className="mb-5 inline-flex rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-4 py-1.5 text-xs font-bold text-[var(--verified-text)]">
            {t('hero.kicker')}
          </p>
          <h1 className="max-w-3xl font-display text-4xl leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
            {t('hero.headline')}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            {t('hero.sub')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--verified)] px-6 text-sm font-bold text-white hover:bg-[var(--verified-hover)] cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {t('hero.watch')}
            </button>
            <Link
              href={dashboardHref || '/register'}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {dashboardHref ? t('nav.openDashboard') : t('nav.createAccount')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Torn-edge cafeteria receipt card */}
        <div className="rounded-[28px] bg-[var(--ink)] p-5 text-[var(--on-ink)] shadow-[var(--shadow-lift)] sm:p-8">
          <div
            className="flex rounded-full bg-white/10 p-1"
            role="group"
            aria-label="Receipt verification mode"
          >
            <button
              type="button"
              onClick={() => setGate('screenshot')}
              aria-pressed={gate === 'screenshot'}
              className={`min-h-11 flex-1 rounded-full px-3 text-xs font-bold transition-colors sm:text-sm cursor-pointer ${
                gate === 'screenshot'
                  ? 'bg-[var(--clay-solid)] text-white'
                  : 'text-[var(--on-ink-secondary)] hover:text-white'
              }`}
            >
              {t('hero.screenshot')}
            </button>
            <button
              type="button"
              onClick={() => setGate('wallet')}
              aria-pressed={gate === 'wallet'}
              className={`min-h-11 flex-1 rounded-full px-3 text-xs font-bold transition-colors sm:text-sm cursor-pointer ${
                gate === 'wallet'
                  ? 'bg-[var(--verified)] text-white'
                  : 'text-[var(--on-ink-secondary)] hover:text-white'
              }`}
            >
              {t('hero.wallet')}
            </button>
          </div>

          <div className="receipt-torn-bottom mt-6 rounded-t-2xl bg-[var(--paper)] p-6 pb-8 text-[var(--ink)]">
            <div className="flex items-start justify-between border-b border-dashed border-[var(--paper-border)] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--paper-muted)]">
                  {t('hero.receiptTitle')}
                </p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums">95.00 ETB</p>
              </div>
              <span className="font-mono text-xs font-semibold text-[var(--paper-muted)]">
                JPV-2026-0095
              </span>
            </div>

            <div className="flex items-center justify-between py-4 text-sm font-medium">
              <span>Beyaynetu lunch</span>
              <span className="font-mono">1 × 95.00</span>
            </div>

            <div
              className={`grid min-h-28 place-items-center rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
                gate === 'wallet'
                  ? 'border-[var(--verified)] bg-[var(--paper-mint)]'
                  : gate === 'screenshot'
                  ? 'border-[var(--paper-clay)] bg-[var(--paper-clay-soft)]'
                  : 'border-[var(--paper-border)] bg-[var(--paper-subtle)]'
              }`}
            >
              {gate === 'wallet' ? (
                <div className="space-y-1.5">
                  <div className="animate-stamp-land inline-block rounded-full border-4 border-[var(--verified)] px-5 py-1.5 font-display text-2xl font-black tracking-wide text-[var(--paper-verified)] sm:text-3xl">
                    {t('hero.paid')}
                  </div>
                  <p className="text-xs font-semibold text-[var(--paper-verified)]">
                    {t('hero.release')}
                  </p>
                </div>
              ) : gate === 'screenshot' ? (
                <div className="space-y-1">
                  <p className="font-display text-xl font-black tracking-wide text-[var(--paper-clay)]">
                    {t('hero.notConfirmed')}
                  </p>
                  <p className="text-xs font-semibold text-[var(--paper-clay)]">
                    {t('hero.held')}
                  </p>
                </div>
              ) : (
                <p className="font-mono text-xs font-semibold text-[var(--paper-muted)]">
                  {t('hero.waiting')}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Why Jimma — Problem at the counter + Photo strip */}
      <section id="why" className="mx-auto max-w-7xl border-t border-[var(--border-subtle)] px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
          <div>
            <p className="text-sm font-bold text-[var(--clay)]">{t('why.kicker')}</p>
            <h2 className="mt-2 font-display text-3xl font-bold sm:text-5xl">{t('why.title')}</h2>
          </div>
          <p className="text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            {t('why.body')}
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PHOTOS.map(({ file, key }, index) => (
            <figure
              key={file}
              className={index === 1 ? 'lg:translate-y-5' : undefined}
            >
              <PhotoSlot
                file={file}
                alt={t(key)}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="h-56 rounded-[28px] border border-[var(--border-subtle)]"
              />
              <figcaption className="mt-2 px-1 text-xs font-semibold text-[var(--text-muted)]">
                {t(key)}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Dark Band: Sticky Phone Scroll Story + 8-step flow */}
      <section id="how" className="bg-[var(--ink)] py-20 text-[var(--on-ink)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-3xl font-bold sm:text-5xl">{t('how.title')}</h2>

          {/* Sticky Phone Scroll Story */}
          <div className="mt-12 grid gap-10 lg:grid-cols-[0.95fr_1.05fr]">
            <div>
              {[1, 2, 3, 4].map((step) => {
                const idx = step - 1;
                const active = phoneStep === idx;
                return (
                  <article
                    key={step}
                    data-step={idx}
                    className="border-b border-white/10 py-8 lg:min-h-[38vh] lg:py-10"
                  >
                    <button
                      type="button"
                      onClick={() => setPhoneStep(idx)}
                      aria-current={active ? 'step' : undefined}
                      className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--seal-gold)] rounded-2xl p-2 -m-2 cursor-pointer"
                    >
                      <span className="font-mono text-sm font-bold text-[var(--seal-gold)]">
                        0{step}
                      </span>
                      <h3 className="mt-2 font-display text-2xl font-bold text-[var(--on-ink)]">
                        {t(`phone.s${step}.title` as never)}
                      </h3>
                      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--on-ink-secondary)]">
                        {t(`phone.s${step}.body` as never)}
                      </p>
                    </button>

                    {/* Mobile / reduced-motion static stacked phone screen */}
                    <div className={reducedMotion ? 'mt-5 block max-w-xs' : 'mt-5 block max-w-xs lg:hidden'}>
                      <PhoneScreen step={idx} t={t} />
                    </div>
                  </article>
                );
              })}
            </div>

            {!reducedMotion && (
              <div className="hidden items-start lg:flex lg:sticky lg:top-24 lg:self-start">
                <div className="mx-auto w-[330px] rounded-[44px] border-[10px] border-white/15 bg-[var(--ink)] p-2 shadow-2xl">
                  <PhoneScreen step={phoneStep} t={t} />
                </div>
              </div>
            )}
          </div>

          {/* 8-Step Flow (last step highlighted) */}
          <div className="mt-20 border-t border-white/15 pt-16">
            <h3 className="font-display text-2xl font-bold sm:text-3xl">
              {t('how.stepsTitle')}
            </h3>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((n) => {
                const isLast = n === 8;
                return (
                  <li
                    key={n}
                    className={
                      isLast
                        ? 'rounded-[24px] border-2 border-[var(--seal-gold)] bg-[var(--verified)] p-5 text-white'
                        : 'rounded-[24px] border border-white/15 bg-white/5 p-5 text-[var(--on-ink)]'
                    }
                  >
                    <span
                      className={`font-mono text-xs font-bold ${
                        isLast ? 'text-[var(--seal-gold)]' : 'text-[var(--on-ink-muted)]'
                      }`}
                    >
                      0{n}
                    </span>
                    <p className="mt-3 text-sm font-semibold leading-relaxed">
                      {t(`how.s${n}` as never)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Three Roles */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">{t('roles.title')}</h2>
        <div className="mt-8 grid divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] md:grid-cols-3 md:divide-x md:divide-y-0">
          {[
            { icon: QrCode, title: t('roles.student'), body: t('roles.studentBody') },
            { icon: Store, title: t('roles.vendor'), body: t('roles.vendorBody') },
            { icon: UserCheck, title: t('roles.admin'), body: t('roles.adminBody') },
          ].map((role) => {
            const Icon = role.icon;
            return (
              <div key={role.title} className="p-6 sm:p-8">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--mint-wash)] text-[var(--verified-text)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold">{role.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {role.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Honest Promises vs Non-Promises */}
      <section id="promise" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:pb-20">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">{t('promise.title')}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-[28px] border border-[var(--verified-border)] bg-[var(--mint-wash)] p-7">
            <h3 className="font-display text-2xl font-bold text-[var(--verified-text)]">
              {t('promise.doTitle')}
            </h3>
            <ul className="mt-5 space-y-3 text-sm font-medium text-[var(--text-primary)]">
              {(['promise.do1', 'promise.do2', 'promise.do3'] as const).map((k) => (
                <li key={k} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
                  <span>{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[28px] border border-[var(--clay-border)] bg-[var(--bg-surface)] p-7">
            <h3 className="font-display text-2xl font-bold text-[var(--clay-text)]">
              {t('promise.dontTitle')}
            </h3>
            <ul className="mt-5 space-y-3 text-sm font-medium text-[var(--text-primary)]">
              {(['promise.dont1', 'promise.dont2', 'promise.dont3', 'promise.dont4'] as const).map((k) => (
                <li key={k} className="flex items-start gap-3">
                  <X className="mt-0.5 h-5 w-5 shrink-0 text-[var(--clay-text)]" aria-hidden="true" />
                  <span>{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Validation Targets (labelled proposed, not results) */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:pb-20">
        <div className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">{t('targets.title')}</h2>
            <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3.5 py-1 text-xs font-bold text-[var(--amber-text)]">
              {t('targets.note')}
            </span>
          </div>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {(['targets.1', 'targets.2', 'targets.3'] as const).map((k) => (
              <li
                key={k}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 text-sm leading-relaxed text-[var(--text-primary)]"
              >
                <ShieldCheck className="mb-3 h-5 w-5 text-[var(--verified-text)]" aria-hidden="true" />
                {t(k)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Roadmap (with "You are here", no arbitrary numbered markers) */}
      <section id="roadmap" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:pb-20">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">{t('roadmap.title')}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {([
            { n: 1, tagKey: 'roadmap.here' as const, active: true },
            { n: 2, tagKey: 'roadmap.next' as const, active: false },
            { n: 3, tagKey: 'roadmap.later' as const, active: false },
            { n: 4, tagKey: 'roadmap.decision' as const, active: false },
          ] as const).map(({ n, tagKey, active }) => (
            <article
              key={n}
              className={
                active
                  ? 'rounded-[28px] border-2 border-[var(--seal-gold)] bg-[var(--ink)] p-6 text-[var(--on-ink)]'
                  : 'rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)]'
              }
            >
              <span
                className={
                  active
                    ? 'inline-block rounded-full bg-[var(--seal-gold)] px-3 py-1 text-xs font-bold text-[var(--ink)]'
                    : 'inline-block rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--text-muted)]'
                }
              >
                {t(tagKey)}
              </span>
              <h3 className="mt-5 font-display text-xl font-bold">
                {t(`roadmap.${n}` as never)}
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed ${
                  active ? 'text-[var(--on-ink-secondary)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {t(`roadmap.${n}b` as never)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Team grouped by discipline */}
      <section id="team" className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">{t('team.title')}</h2>
            <p className="text-xs text-[var(--text-muted)]">{t('team.note')}</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['product', 'engineering', 'campus', 'research'] as const).map((key) => (
              <article
                key={key}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6"
              >
                <h3 className="font-display text-xl font-bold">{t(`team.${key}`)}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {t(`team.${key}Body`)}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA with Jimma Campus Photo & Dark Overlay */}
      <section className="relative isolate min-h-[420px] overflow-hidden">
        <PhotoSlot
          file="jimma-campus.jpg"
          alt={t('why.photo')}
          sizes="100vw"
          showPlaceholderCaption={false}
          className="absolute inset-0 -z-20 h-full w-full"
        />
        <div className="absolute inset-0 -z-10 bg-[var(--ink)]/85" />
        <div className="mx-auto grid min-h-[420px] max-w-7xl content-center px-4 py-16 text-[var(--on-ink)] sm:px-6">
          <h2 className="max-w-3xl font-display text-4xl font-bold leading-tight sm:text-5xl">
            {t('cta.title')}
          </h2>
          <p className="mt-4 max-w-xl text-base text-[var(--on-ink-secondary)]">
            {t('cta.body')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={dashboardHref || '/register'}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--seal-gold)] px-7 text-sm font-bold text-[var(--ink)] hover:opacity-95"
            >
              {dashboardHref ? t('nav.openDashboard') : t('nav.createAccount')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>{t('footer.line')}</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>{t('trust.strip')}</span>
            <span>·</span>
            <span>{t('lang.note')}</span>
          </div>
        </div>
      </footer>

      <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </main>
  );
}
