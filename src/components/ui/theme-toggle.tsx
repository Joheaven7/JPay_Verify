'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n/use-t';

export type ThemeChoice = 'light' | 'system' | 'dark';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const [theme, setTheme] = useState<ThemeChoice>('system');

  useEffect(() => {
    const saved = localStorage.getItem('jpay-theme');
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved);
    }
  }, []);

  function applyTheme(next: ThemeChoice) {
    setTheme(next);
    if (next === 'system') {
      localStorage.removeItem('jpay-theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.classList.toggle('dark', prefersDark);
    } else {
      localStorage.setItem('jpay-theme', next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
  }

  if (compact) {
    const toggleSimple = () => {
      const currentlyDark = document.documentElement.classList.contains('dark');
      applyTheme(currentlyDark ? 'light' : 'dark');
    };
    return (
      <button
        type="button"
        onClick={toggleSimple}
        aria-label={theme === 'dark' ? t('theme.light') : t('theme.dark')}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
      >
        <Sun className="hidden h-4 w-4 dark:block" />
        <Moon className="block h-4 w-4 dark:hidden" />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
    >
      {([
        ['light', Sun, t('theme.light')],
        ['system', Monitor, t('theme.system')],
        ['dark', Moon, t('theme.dark')],
      ] as const).map(([key, Icon, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => applyTheme(key)}
          aria-label={label}
          aria-pressed={theme === key}
          className={cn(
            'flex min-h-10 min-w-10 items-center justify-center rounded-full transition-colors cursor-pointer',
            theme === key
              ? 'bg-[var(--bg-surface)] text-[var(--verified-text)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}
