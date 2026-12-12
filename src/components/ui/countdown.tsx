'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ExpiryCountdown({
  expiresAt,
  isTerminal = false,
  className,
}: {
  expiresAt: string | Date;
  isTerminal?: boolean;
  className?: string;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    new Date(expiresAt).getTime() - Date.now()
  );

  useEffect(() => {
    if (isTerminal) return;
    const tick = () => {
      setRemainingMs(new Date(expiresAt).getTime() - Date.now());
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, isTerminal]);

  if (isTerminal) return null;

  if (remainingMs <= 0) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-[var(--clay-border)] bg-[var(--clay-soft)] px-3 py-1 font-mono text-xs font-semibold text-[var(--clay-text)]',
          className
        )}
      >
        <Clock className="h-3.5 w-3.5" />
        Expired
      </span>
    );
  }

  const totalSecs = Math.floor(remainingMs / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const urgent = totalSecs < 120;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums',
        urgent
          ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
        className
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} left
    </span>
  );
}
