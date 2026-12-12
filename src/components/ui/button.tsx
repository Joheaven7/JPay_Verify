import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'subtle' | 'gold';
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants: Record<string, string> = {
      primary:
        'bg-[var(--verified)] text-white hover:bg-[var(--verified-hover)] border border-transparent',
      secondary:
        'bg-[var(--ink)] text-[var(--on-ink)] hover:opacity-90 border border-transparent dark:bg-[var(--bg-raised)] dark:border-[var(--border-strong)]',
      outline:
        'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
      subtle:
        'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--mint-wash)] border border-transparent',
      danger:
        'bg-[var(--clay-solid)] text-white hover:opacity-90 border border-transparent',
      ghost:
        'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent',
      gold:
        'bg-[var(--seal-gold)] text-[var(--ink)] hover:opacity-95 border border-transparent font-bold',
    };

    const sizes: Record<string, string> = {
      xs: 'min-h-9 px-3 text-xs rounded-full',
      sm: 'min-h-11 px-4 text-xs rounded-full',
      md: 'min-h-11 px-5 text-sm rounded-full',
      lg: 'min-h-12 px-6 text-sm rounded-full',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--verified)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.99]',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
