import * as React from 'react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'default',
}: {
  label: string;
  value: React.ReactNode;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const valueTone: Record<string, string> = {
    default: 'text-[var(--text-primary)]',
    success: 'text-[var(--verified-text)]',
    warning: 'text-[var(--amber-text)]',
    danger: 'text-[var(--clay-text)]',
    info: 'text-[var(--info-text)]',
  };

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold text-[var(--text-muted)] truncate">{label}</p>
          <div className={cn('font-mono text-2xl font-bold tracking-tight tabular-nums', valueTone[tone])}>
            {value}
          </div>
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-wash)] text-[var(--verified-text)]">
            {icon}
          </div>
        )}
      </div>
      {subtext && (
        <p className="mt-2.5 text-xs text-[var(--text-muted)]">{subtext}</p>
      )}
    </div>
  );
}
