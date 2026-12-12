'use client';

import { Languages } from 'lucide-react';
import { useT, type Locale } from '@/i18n/use-t';
import { cn } from '@/lib/utils';

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useT();

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <Languages className="h-4 w-4 text-[var(--text-muted)] hidden sm:block" aria-hidden="true" />
      <select
        aria-label={t('lang.label')}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="min-h-11 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
      >
        <option value="en">{t('lang.en')}</option>
        <option value="am">{t('lang.am')}</option>
        <option value="om">{t('lang.om')}</option>
      </select>
    </div>
  );
}
