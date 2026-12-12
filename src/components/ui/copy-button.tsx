'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  toastMessage,
  className,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  toastMessage?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { pushToast } = useToast();

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      if (toastMessage) {
        pushToast({ title: toastMessage, tone: 'success' });
      }
      setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({
        title: 'Could not copy automatically.',
        actionHint: 'Select the reference text and copy it manually.',
        tone: 'error',
      });
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer',
        copied && 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]',
        className
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
