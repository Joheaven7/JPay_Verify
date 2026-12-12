'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
  ShieldCheck,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { PhotoSlot } from '@/components/ui/photo-slot';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useT } from '@/i18n/use-t';

const registerSchema = z
  .object({
    role: z.enum(['STUDENT', 'VENDOR']),
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    studentIdNumber: z.string().optional(),
    department: z.string().optional(),
    campus: z.string().optional(),
    businessName: z.string().optional(),
    campusLocation: z.string().optional(),
    walletPointer: z.string().optional(),
  })
  .superRefine((vals, ctx) => {
    if (vals.role === 'STUDENT' && !vals.studentIdNumber?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['studentIdNumber'],
        message: 'Student ID is required',
      });
    }
    if (vals.role === 'VENDOR') {
      if (!vals.businessName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['businessName'],
          message: 'Business name is required',
        });
      }
      if (!vals.campusLocation?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['campusLocation'],
          message: 'Campus location is required',
        });
      }
    }
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useT();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'STUDENT',
      campus: 'Jimma University Main Campus',
    },
  });

  const role = watch('role');
  const passwordValue = watch('password') || '';
  const hasGoodStrength = passwordValue.length >= 8 && (/\d/.test(passwordValue) || /[^a-zA-Z0-9]/.test(passwordValue));

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        let message = t('auth.createError');
        try {
          const payload = await res.json() as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // Keep the localized fallback when the response is not JSON.
        }
        setServerError(message);
        return;
      }
      router.push(values.role === 'VENDOR' ? '/vendor' : '/student');
      router.refresh();
    } catch {
      setServerError(t('auth.createError'));
    }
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
          <div>
            <div className="flex items-center gap-3">
              <img src="/jpay-mark.png" alt="JPay Verify" className="h-11 w-11 rounded-xl bg-[var(--paper)] p-1 object-contain" />
              <span className="font-display text-xl font-bold">JPay Verify</span>
            </div>
            <h1 className="mt-8 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {t('auth.createTitle')}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--on-ink-secondary)]">
              {t('auth.createBody')}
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

          <div className="mt-8 overflow-hidden rounded-2xl border border-white/15">
            <PhotoSlot
              file="jimma-campus.jpg"
              alt={t('why.photo')}
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="h-36 w-full"
            />
          </div>
        </aside>

        {/* Registration Form */}
        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>{t('auth.createTitle')}</CardTitle>
              <CardDescription>{t('auth.createBody')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <fieldset>
                  <legend className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                    Account role
                  </legend>
                  <div className="grid grid-cols-2 gap-3">
                    <label
                      className={`flex min-h-14 items-center gap-3 rounded-2xl border p-3.5 text-sm cursor-pointer transition-colors ${
                        role === 'STUDENT'
                          ? 'border-[var(--verified)] bg-[var(--mint-wash)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <input type="radio" value="STUDENT" {...register('role')} className="sr-only" />
                      <GraduationCap className="h-5 w-5 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
                      <div>
                        <span className="block font-bold text-[var(--text-primary)]">{t('auth.student')}</span>
                        <span className="text-xs text-[var(--text-muted)]">{t('auth.studentHint')}</span>
                      </div>
                    </label>

                    <label
                      className={`flex min-h-14 items-center gap-3 rounded-2xl border p-3.5 text-sm cursor-pointer transition-colors ${
                        role === 'VENDOR'
                          ? 'border-[var(--verified)] bg-[var(--mint-wash)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <input type="radio" value="VENDOR" {...register('role')} className="sr-only" />
                      <Store className="h-5 w-5 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
                      <div>
                        <span className="block font-bold text-[var(--text-primary)]">{t('auth.vendor')}</span>
                        <span className="text-xs text-[var(--text-muted)]">{t('auth.vendorHint')}</span>
                      </div>
                    </label>
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-fullname" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('auth.fullName')}
                    </label>
                    <input
                      id="reg-fullname"
                      {...register('fullName')}
                      placeholder="Abebe Bikila"
                      className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">{errors.fullName.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('auth.email')}
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      {...register('email')}
                      placeholder="student@ju.edu.et"
                      className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">{errors.email.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('auth.password')}
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      {...register('password')}
                      className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 pr-12 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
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
                  <p
                    className={`mt-1.5 text-xs ${
                      hasGoodStrength ? 'font-semibold text-[var(--verified-text)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {hasGoodStrength ? t('auth.strengthOk') : t('auth.strength')}
                  </p>
                  {errors.password && (
                    <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">{errors.password.message}</p>
                  )}
                </div>

                {role === 'STUDENT' ? (
                  <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-student-id" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('auth.studentId')}
                      </label>
                      <input
                        id="reg-student-id"
                        {...register('studentIdNumber')}
                        placeholder="RU/1042/16"
                        className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                      />
                      {errors.studentIdNumber && (
                        <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">
                          {errors.studentIdNumber.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="reg-department" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('auth.department')}
                      </label>
                      <input
                        id="reg-department"
                        {...register('department')}
                        placeholder="Computer Science"
                        className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-business" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                          {t('auth.business')}
                        </label>
                        <input
                          id="reg-business"
                          {...register('businessName')}
                          placeholder="JiT Engineering Cafe"
                          className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                        />
                        {errors.businessName && (
                          <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">
                            {errors.businessName.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="reg-location" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                          {t('auth.location')}
                        </label>
                        <input
                          id="reg-location"
                          {...register('campusLocation')}
                          placeholder="Engineering Block B"
                          className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                        />
                        {errors.campusLocation && (
                          <p className="mt-1 text-xs font-medium text-[var(--clay-text)]">
                            {errors.campusLocation.message}
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-wallet" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('auth.wallet')}
                      </label>
                      <input
                        id="reg-wallet"
                        {...register('walletPointer')}
                        placeholder="$happy-life-bank-backend/accounts/my-shop"
                        className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--verified)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {role === 'VENDOR' && (
                  <p className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-xs font-medium text-[var(--amber-text)]">
                    {t('auth.pendingVendor')}
                  </p>
                )}

                {serverError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-4 py-3 text-xs font-semibold text-[var(--clay-text)]"
                  >
                    {serverError}
                  </div>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {isSubmitting ? t('auth.working') : t('auth.submitCreate')}
                </Button>

                <p className="text-center text-xs text-[var(--text-muted)]">
                  {t('auth.have')}{' '}
                  <Link href="/login" className="font-bold text-[var(--verified-text)] hover:underline">
                    {t('nav.signIn')}
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
