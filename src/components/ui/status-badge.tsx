'use client';

import { cn } from '@/lib/utils';
import { useT } from '@/i18n/use-t';
import type { MessageKey } from '@/i18n/en';

const TONE_CLASSES: Record<
  string,
  { wrap: string; dot: string }
> = {
  neutral: {
    wrap: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    dot: 'bg-[var(--text-muted)]',
  },
  info: {
    wrap: 'bg-[var(--info-soft)] text-[var(--info-text)] border-[var(--info-border)]',
    dot: 'bg-[var(--info-text)]',
  },
  warning: {
    wrap: 'bg-[var(--amber-soft)] text-[var(--amber-text)] border-[var(--amber-border)]',
    dot: 'bg-[var(--seal-gold)]',
  },
  success: {
    wrap: 'bg-[var(--mint-wash)] text-[var(--verified-text)] border-[var(--verified-border)]',
    dot: 'bg-[var(--verified)]',
  },
  danger: {
    wrap: 'bg-[var(--clay-soft)] text-[var(--clay-text)] border-[var(--clay-border)]',
    dot: 'bg-[var(--clay)]',
  },
};

const STATUS_MAP: Record<string, { labelKey?: MessageKey; fallback: string; tone: string }> = {
  CREATED: { labelKey: 'status.CREATED', fallback: 'Created', tone: 'neutral' },
  AWAITING_PAYMENT: { labelKey: 'status.AWAITING_PAYMENT', fallback: 'Awaiting payment', tone: 'info' },
  PAYMENT_PENDING: { labelKey: 'status.PAYMENT_PENDING', fallback: 'Payment pending', tone: 'warning' },
  AUTHORIZATION_REQUIRED: { labelKey: 'status.AUTHORIZATION_REQUIRED', fallback: 'Consent needed', tone: 'warning' },
  AUTHORIZED: { labelKey: 'status.AUTHORIZED', fallback: 'Authorized', tone: 'info' },
  PROCESSING: { labelKey: 'status.PROCESSING', fallback: 'Processing', tone: 'info' },
  PAID: { labelKey: 'status.PAID', fallback: 'Paid', tone: 'success' },
  PARTIAL: { labelKey: 'status.PARTIAL', fallback: 'Partial', tone: 'danger' },
  DECLINED: { labelKey: 'status.DECLINED', fallback: 'Declined', tone: 'danger' },
  FAILED: { labelKey: 'status.FAILED', fallback: 'Failed', tone: 'danger' },
  EXPIRED: { labelKey: 'status.EXPIRED', fallback: 'Expired', tone: 'neutral' },
  NOT_CONFIRMED: { labelKey: 'status.NOT_CONFIRMED', fallback: 'Not confirmed', tone: 'danger' },
  REFUND_PENDING: { fallback: 'Refund pending', tone: 'warning' },
  REFUNDED: { fallback: 'Refunded', tone: 'neutral' },
  APPROVED: { labelKey: 'status.APPROVED', fallback: 'Approved', tone: 'success' },
  PENDING: { labelKey: 'status.PENDING', fallback: 'Pending approval', tone: 'warning' },
  SUSPENDED: { labelKey: 'status.SUSPENDED', fallback: 'Suspended', tone: 'danger' },
  SIMULATION: { fallback: 'Simulation', tone: 'warning' },
  REAL_TEST_INTEGRATION: { fallback: 'Testnet', tone: 'info' },
  STUDENT: { labelKey: 'auth.student', fallback: 'Student', tone: 'info' },
  VENDOR: { labelKey: 'auth.vendor', fallback: 'Vendor', tone: 'success' },
  ADMIN: { labelKey: 'nav.admin', fallback: 'Admin', tone: 'neutral' },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const { t } = useT();
  const entry = STATUS_MAP[status] ?? {
    fallback: status,
    tone: 'neutral',
  };
  const label = entry.labelKey ? t(entry.labelKey) : entry.fallback;
  const palette = TONE_CLASSES[entry.tone] ?? TONE_CLASSES.neutral;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-tight whitespace-nowrap',
        palette.wrap,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', palette.dot)} />
      {label}
    </span>
  );
}
