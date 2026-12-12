import * as React from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-6 py-10 text-center',
        className
      )}
    >
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--verified-text)]">
          {icon}
        </div>
      )}
      <h4 className="font-display text-base font-bold text-[var(--text-primary)]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading content">
      <div className="flex items-center justify-between gap-4 rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="space-y-2.5">
          <div className="h-7 w-56 rounded-full bg-[var(--bg-subtle)]" />
          <div className="h-4 w-72 rounded-full bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-11 w-32 rounded-full bg-[var(--bg-subtle)]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="h-3 w-24 rounded-full bg-[var(--bg-subtle)]" />
            <div className="mt-4 h-7 w-32 rounded-full bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
      <div className="h-80 rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    </div>
  );
}
