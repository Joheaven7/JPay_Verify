'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Home,
  QrCode,
  Store,
  MonitorSmartphone,
  LayoutDashboard,
  FlaskConical,
  Wallet,
  CreditCard,
  Receipt,
  Settings,
  HelpCircle,
  Users,
  Activity,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n/use-t';
import { useToast } from '@/components/ui/toast';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { isDashboardNavigationActive } from '@/lib/dashboard-navigation';

interface NavUser {
  id: string;
  fullName: string;
  email: string;
  role: 'STUDENT' | 'VENDOR' | 'ADMIN';
}

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useT();
  const { pushToast } = useToast();
  const [user, setUser] = useState<NavUser | null>(null);
  const [paymentMode, setPaymentMode] = useState('SIMULATION');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHash, setActiveHash] = useState('');
  const lastDeniedRef = useRef<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => {});
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => d.activePaymentMode && setPaymentMode(d.activePaymentMode))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash);
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    const denied = searchParams.get('denied');
    if (denied === '1' && lastDeniedRef.current !== pathname) {
      lastDeniedRef.current = pathname;
      pushToast({
        title: t('denied.toast'),
        actionHint: 'Use the navigation links available for your account.',
        tone: 'warning',
      });
      router.replace(pathname);
    } else if (!denied) {
      lastDeniedRef.current = null;
    }
  }, [searchParams, pathname, router, pushToast, t]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const publicRoute = pathname === '/' || pathname === '/login' || pathname === '/register' || pathname.startsWith('/pay/') || pathname.startsWith('/receipt/') || pathname === '/wallet-consent';

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/login');
    router.refresh();
  }

  if (publicRoute) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="no-print border-b border-[var(--border-subtle)] bg-[var(--ink)] px-4 py-2 text-center text-xs font-semibold text-[var(--on-ink)]">
          <span>{t('trust.strip')}</span>
          <span className="mx-2 opacity-50">·</span>
          <span className="font-mono">{t('trust.mode')}: {paymentMode}</span>
        </div>
        <div key={pathname} className="animate-page-enter">
          {children}
        </div>
      </div>
    );
  }

  const role = user?.role;
  const nav = role === 'STUDENT'
    ? [
        { group: 'MAIN', href: '/student#overview', label: 'Overview', icon: Home },
        { group: 'MAIN', href: '/student#wallets', label: 'My Wallets', icon: Wallet },
        { group: 'MAIN', href: '/student#make-payment', label: 'Make a Payment', icon: QrCode },
        { group: 'MAIN', href: '/student?view=history#history', label: 'Payment History', icon: CreditCard },
        { group: 'MAIN', href: '/student?view=receipts#receipts', label: 'My Receipts', icon: Receipt },
        { group: 'ACCOUNT', href: '/student#profile', label: 'My Profile', icon: Users },
        { group: 'ACCOUNT', href: '/student#settings', label: 'Settings', icon: Settings },
        { group: 'ACCOUNT', href: '/#how', label: 'Help & Support', icon: HelpCircle },
      ]
    : role === 'VENDOR'
    ? [
        { group: 'OVERVIEW', href: '/vendor#overview', label: 'Dashboard', icon: LayoutDashboard },
        { group: 'PAYMENT MANAGEMENT', href: '/vendor#orders', label: 'Orders & Requests', icon: CreditCard },
        { group: 'PAYMENT MANAGEMENT', href: '/vendor#qr', label: 'QR Code Management', icon: QrCode },
        { group: 'PAYMENT MANAGEMENT', href: '/vendor#requests', label: 'Payment Requests', icon: QrCode },
        { group: 'PAYMENT MANAGEMENT', href: '/vendor#incoming', label: 'Incoming Payments', icon: Activity },
        { group: 'PAYMENT MANAGEMENT', href: '/vendor/counter', label: 'Payment Counter', icon: MonitorSmartphone },
        { group: 'BUSINESS', href: '/vendor#transactions', label: 'Transactions', icon: Activity },
        { group: 'BUSINESS', href: '/vendor#analytics', label: 'Analytics & Reports', icon: CreditCard },
        { group: 'BUSINESS', href: '/vendor#profile', label: 'Business Profile', icon: Store },
        { group: 'ACCOUNT', href: '/vendor#settings', label: 'Settings', icon: Settings },
        { group: 'ACCOUNT', href: '/vendor#help', label: 'Help & Support', icon: HelpCircle },
      ]
    : role === 'ADMIN'
    ? [
        { group: 'OVERVIEW', href: '/admin?tab=overview', label: 'Dashboard', icon: LayoutDashboard },
        { group: 'USER MANAGEMENT', href: '/admin?tab=users', label: 'All Users', icon: Users },
        { group: 'USER MANAGEMENT', href: '/admin?tab=vendors', label: 'Vendors', icon: Store },
        { group: 'PAYMENT OPERATIONS', href: '/admin?tab=orders', label: 'Orders & Disputes', icon: CreditCard },
        { group: 'PAYMENT OPERATIONS', href: '/admin?tab=verification', label: 'Payment Verification', icon: ShieldCheck },
        { group: 'INTEGRATIONS', href: '/admin?tab=providers', label: 'Payment Providers', icon: Activity },
        { group: 'SYSTEM MANAGEMENT', href: '/admin?tab=audit', label: 'Audit Logs', icon: Receipt },
        { group: 'SYSTEM MANAGEMENT', href: '/demo', label: 'Demo Tools', icon: FlaskConical },
      ]
    : [];

  function isNavActive(item: (typeof nav)[number]) {
    if (!role) return false;
    return isDashboardNavigationActive({
      role,
      pathname,
      href: item.href,
      tab: searchParams.get('tab'),
      view: searchParams.get('view'),
      hash: activeHash,
    });
  }


  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className={cn('no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r lg:flex', role === 'ADMIN' ? 'border-white/10 bg-[var(--ink)] text-[var(--on-ink)]' : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]')}>
        <Link href="/" className={cn('flex h-16 items-center gap-2.5 border-b px-5', role === 'ADMIN' ? 'border-white/10' : 'border-[var(--border-subtle)]')}>
          <img src="/jpay-mark.png" alt="" className="h-9 w-9 object-contain" />
          <span className="font-display text-lg font-bold tracking-tight">JPay Verify</span>
        </Link>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
          {nav.map((item, index) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <div key={`${item.href}-${item.label}`}>
                {nav[index - 1]?.group !== item.group && <p className={cn('mb-1 mt-4 px-3.5 text-[10px] font-bold tracking-[0.14em]', role === 'ADMIN' ? 'text-slate-400' : 'text-[var(--text-muted)]')}>{item.group}</p>}
                <Link href={item.href} aria-current={active ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors', active ? (role === 'ADMIN' ? 'bg-white/10 text-white' : 'bg-[var(--mint-wash)] text-[var(--verified-text)]') : (role === 'ADMIN' ? 'text-slate-300 hover:bg-white/10 hover:text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'))}>
                  <Icon className="h-4 w-4 shrink-0" />{item.label}
                </Link>
              </div>
            );
          })}
        </nav>
        <div className={cn('border-t p-4 space-y-3', role === 'ADMIN' ? 'border-white/10' : 'border-[var(--border-subtle)]')}>
          <div className={cn('rounded-2xl border p-3 text-xs', role === 'ADMIN' ? 'border-white/10 bg-white/5' : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]')}>
                <p className={role === 'ADMIN' ? 'text-slate-300' : 'text-[var(--text-muted)]'}>{t('trust.mode')}</p>
            <p className={cn('mt-1 font-mono font-semibold', role === 'ADMIN' ? 'text-white' : 'text-[var(--text-primary)]')}>{paymentMode}</p>
          </div>
          {user && (
            <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--verified)] text-sm font-bold text-white">
                {user.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm font-semibold', role === 'ADMIN' ? 'text-white' : 'text-[var(--text-primary)]')}>{user.fullName}</p>
                <p className={cn('font-mono text-[11px]', role === 'ADMIN' ? 'text-slate-300' : 'text-[var(--text-muted)]')}>{user.role}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                aria-label={t('nav.signOut')}
                title={t('nav.signOut')}
                className={cn('flex min-h-11 min-w-11 items-center justify-center rounded-full cursor-pointer', role === 'ADMIN' ? 'text-slate-300 hover:bg-white/10 hover:text-white' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-h-16 items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                aria-label={t('nav.menu')}
                onClick={() => setMobileOpen(true)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="truncate text-xs font-semibold text-[var(--text-muted)]">
                {t('trust.strip')} · <span className="font-mono">{paymentMode}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <LanguageSwitcher className="hidden sm:inline-flex" />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {mobileOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
            <button
              type="button"
              aria-label={t('nav.close')}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-[var(--ink)]/65"
            />
            <aside className="relative flex h-full w-72 flex-col bg-[var(--bg-surface)] p-4">
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex h-14 items-center justify-between px-2">
                  <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2">
                    <img src="/jpay-mark.png" alt="" className="h-8 w-8 object-contain" />
                    <span className="font-display text-lg font-bold">JPay Verify</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label={t('nav.close')}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto">
                  {nav.map((item, index) => {
                    const Icon = item.icon;
                    const active = isNavActive(item);
                    return (
                      <div key={`${item.href}-${item.label}`}>
                        {nav[index - 1]?.group !== item.group && <p className="mb-1 mt-4 px-3.5 text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)]">{item.group}</p>}
                        <Link href={item.href} aria-current={active ? 'page' : undefined} onClick={() => setMobileOpen(false)} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold', active ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]')}>
                          <Icon className="h-4 w-4" />{item.label}
                        </Link>
                      </div>
                    );
                  })}
                </nav>
              </div>
              <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <LanguageSwitcher className="w-full" />
                {user && (
                  <button
                    type="button"
                    onClick={logout}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.signOut')}
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={pathname} className="animate-page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
