'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Shield,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { PhotoSlot } from '@/components/ui/photo-slot';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useT } from '@/i18n/use-t';
import { homeFor, safeInternalPath } from '@/lib/access';
import type { SessionRole } from '@/lib/session';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  {
    name: 'Abebe Bikila',
    role: 'STUDENT' as const,
    email: 'abebe.bikila@ju.edu.et',
    password: 'Student@Jimma2026!',
    redirect: '/student',
    icon: GraduationCap,
  },
  {
    name: 'Campus Cafeteria',
    role: 'VENDOR' as const,
    email: 'cafeteria@ju.edu.et',
    password: 'Vendor@Jimma2026!',
    redirect: '/vendor',
    icon: Store,
  },
  {
    name: 'Campus Treasury',
    role: 'ADMIN' as const,
    email: 'admin@jimmapay.edu.et',
    password: 'Admin@Jimma2026!',
    redirect: '/admin',
    icon: Shield,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useT();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [simulation, setSimulation] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setSimulation(d.activePaymentMode === 'SIMULATION'))
      .catch(() => setSimulation(false));
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues, redirectTo?: string) {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(t('auth.error'));
        return;
      }

      const role = (data.user?.role || 'STUDENT') as SessionRole;
      const safeNext = safeInternalPath(searchParams.get('next'));
      const target = redirectTo || safeNext || homeFor(role);
      router.push(target);
      router.refresh();
    } catch {
      setServerError(t('auth.error'));
    }
  }

  async function quickLogin(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setValue('email', acc.email);
    setValue('password', acc.password);
    await onSubmit({ email: acc.email, password: acc.password }, acc.redirect);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('nav.home')}
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle compact />
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        {/* Brand Panel */}
        <aside className="relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-[linear-gradient(155deg,var(--ink)_0%,var(--verified-hover)_140%)] p-8 text-[var(--on-ink)] lg:col-span-5">
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <img src="/jpay-mark.png" alt="JPay Verify" className="h-11 w-11 rounded-xl bg-[var(--paper)] p-1 object-contain" />
              <span className="font-display text-xl font-bold">JPay Verify</span>
            </div>
            <h1 className="mt-8 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {t('auth.signInTitle')}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--on-ink-secondary)]">
              {t('auth.signInBody')}
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {(['auth.benefit1', 'auth.benefit2', 'auth.benefit3'] as const).map((k) => (
                <li key={k} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--seal-gold)]" aria-hidden="true" />
                  <span>{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-8 overflow-hidden rounded-2xl border border-white/15">
            <PhotoSlot
              file="jimma-campus.jpg"
              alt={t('why.photo')}
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="h-36 w-full"
            />
          </div>
        </aside>

        {/* Form + Demo Accounts */}
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>{t('auth.signInTitle')}</CardTitle>
              <CardDescription>{t('auth.signInBody')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleSubmit((vals) => onSubmit(vals))} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('auth.email')}
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    placeholder="name@ju.edu.et"
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--verified)] focus:outline-none"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('auth.password')}
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      {...register('password')}
                      placeholder="••••••••"
                      className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 pr-12 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--verified)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('auth.hide') : t('auth.show')}
                      className="absolute right-1 top-0 flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-4 py-3 text-xs font-semibold text-[var(--clay-text)]"
                  >
                    {serverError}
                  </div>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                  {isSubmitting ? t('auth.working') : t('auth.submitSignIn')}
                </Button>
              </form>

              <p className="text-center text-xs text-[var(--text-muted)]">
                {t('auth.new')}{' '}
                <Link href="/register" className="font-bold text-[var(--verified-text)] hover:underline">
                  {t('nav.createAccount')}
                </Link>
              </p>
            </CardContent>
          </Card>

          {simulation && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[var(--verified-text)]" aria-hidden="true" />
                  <CardTitle className="text-base">{t('auth.demoLabel')}</CardTitle>
                </div>
                <CardDescription>
                  Select an account to sign in on the test network.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => quickLogin(acc)}
                      className="flex min-h-11 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-left transition-colors hover:border-[var(--verified)] hover:bg-[var(--mint-wash)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="h-4 w-4 text-[var(--verified-text)]" aria-hidden="true" />
                        <span className="font-mono text-[10px] font-bold text-[var(--text-muted)]">
                          {acc.role}
                        </span>
                      </div>
                      <div className="mt-3">
                        <p className="text-xs font-bold text-[var(--text-primary)]">{acc.name}</p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-muted)]">
                          {acc.email}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
