'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  FlaskConical,
  GraduationCap,
  Home,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  MonitorSmartphone,
  PlusCircle,
  QrCode,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  UserCircle,
  Users,
  Wallet,
  Webhook,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n/use-t';
import { useToast } from '@/components/ui/toast';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { homeFor } from '@/lib/access';

interface NavUser {
  id: string;
  fullName: string;
  email: string;
  role: 'STUDENT' | 'VENDOR' | 'ADMIN';
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const ROUTE_TITLES: Record<string, string> = {
  '/student': 'Overview',
  '/student/vendors': 'Discover Vendors',
  '/student/payments': 'My Payments',
  '/student/transactions': 'Transactions',
  '/student/receipts': 'Receipts',
  '/student/reports': 'Payment Reports',
  '/student/wallets': 'Wallets',
  '/student/profile': 'Profile',
  '/vendor': 'Overview',
  '/vendor/orders': 'Orders',
  '/vendor/orders/create': 'Create Order',
  '/vendor/counter': 'Counter Mode',
  '/vendor/payments': 'Payments',
  '/vendor/transactions': 'Transactions',
  '/vendor/qr': 'QR Management',
  '/vendor/reports': 'Business Reports',
  '/vendor/profile': 'Business Profile',
  '/admin': 'Platform Overview',
  '/admin/users': 'User Management',
  '/admin/students': 'Students',
  '/admin/vendors': 'Vendor Management',
  '/admin/orders': 'Orders',
  '/admin/payments': 'Payments',
  '/admin/transactions': 'Transactions',
  '/admin/verifications': 'Verifications',
  '/admin/webhooks': 'Webhooks',
  '/admin/audit-logs': 'Audit Logs',
  '/admin/reports': 'Platform Analytics',
  '/admin/settings': 'Settings',
  '/demo': 'Demo Lab',
};

function getPageTitleAndCrumbs(pathname: string) {
  const clean = pathname.split('?')[0] || '/';
  if (ROUTE_TITLES[clean]) {
    const segs = clean.split('/').filter(Boolean);
    return {
      title: ROUTE_TITLES[clean],
      crumbs: segs.map((s, idx) => {
        const href = '/' + segs.slice(0, idx + 1).join('/');
        return {
          href,
          label: ROUTE_TITLES[href] || (s.length > 14 ? `${s.slice(0, 8)}…` : s),
        };
      }),
    };
  }
  const segs = clean.split('/').filter(Boolean);
  const crumbs = segs.map((s, idx) => {
    const href = '/' + segs.slice(0, idx + 1).join('/');
    return {
      href,
      label: ROUTE_TITLES[href] || (s.length > 14 ? 'Details' : s.charAt(0).toUpperCase() + s.slice(1)),
    };
  });
  const title = crumbs[crumbs.length - 1]?.label || 'JPay Verify';
  return { title, crumbs };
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
  const [collapsed, setCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const lastDeniedRef = useRef<string | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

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
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setProfileMenuOpen(false);
      }
    }
    function onClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const publicRoute =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/checkout/');

  const navItems: NavItem[] = useMemo(() => {
    if (!user) return [];
    if (user.role === 'STUDENT') {
      return [
        { href: '/student', label: 'Overview', icon: LayoutDashboard, exact: true },
        { href: '/student/vendors', label: 'Discover Vendors', icon: Store },
        { href: '/student/payments', label: 'My Payments', icon: CreditCard },
        { href: '/student/transactions', label: 'Transactions', icon: ListOrdered },
        { href: '/student/receipts', label: 'Receipts', icon: Receipt },
        { href: '/student/reports', label: 'Reports', icon: BarChart3 },
        { href: '/student/wallets', label: 'Wallets', icon: Wallet },
        { href: '/student/profile', label: 'Profile', icon: UserCircle },
      ];
    }
    if (user.role === 'VENDOR') {
      return [
        { href: '/vendor', label: 'Overview', icon: LayoutDashboard, exact: true },
        { href: '/vendor/orders', label: 'Orders', icon: ListOrdered, exact: true },
        { href: '/vendor/orders/create', label: 'Create Order', icon: PlusCircle },
        { href: '/vendor/counter', label: 'Counter Mode', icon: MonitorSmartphone },
        { href: '/vendor/payments', label: 'Payments', icon: CreditCard },
        { href: '/vendor/transactions', label: 'Transactions', icon: FileText },
        { href: '/vendor/qr', label: 'QR Management', icon: QrCode },
        { href: '/vendor/reports', label: 'Reports', icon: BarChart3 },
        { href: '/vendor/profile', label: 'Profile', icon: UserCircle },
      ];
    }
    return [
      { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/students', label: 'Students', icon: GraduationCap },
      { href: '/admin/vendors', label: 'Vendors', icon: Store },
      { href: '/admin/orders', label: 'Orders', icon: ListOrdered },
      { href: '/admin/payments', label: 'Payments', icon: CreditCard },
      { href: '/admin/transactions', label: 'Transactions', icon: Activity },
      { href: '/admin/verifications', label: 'Verifications', icon: CheckSquare },
      { href: '/admin/webhooks', label: 'Webhooks', icon: Webhook },
      { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
      { href: '/demo', label: 'Demo Lab', icon: FlaskConical },
    ];
  }, [user]);

  function isNavActive(item: NavItem) {
    if (item.exact) return pathname === item.href;
    if (item.href === '/vendor/orders' && pathname === '/vendor/orders/create') return false;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setProfileMenuOpen(false);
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

  const { title: pageTitle, crumbs } = getPageTitleAndCrumbs(pathname);
  const profileHref =
    user?.role === 'ADMIN'
      ? '/admin/settings'
      : user?.role === 'VENDOR'
      ? '/vendor/profile'
      : '/student/profile';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 lg:flex',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link
            href={user ? homeFor(user.role) : '/'}
            className="flex items-center gap-2.5 min-w-0"
          >
            <img src="/jpay-mark.png" alt="JPay Verify" className="h-9 w-9 shrink-0 object-contain" />
            {!collapsed && (
              <span className="truncate font-display text-lg font-bold tracking-tight">
                JPay Verify
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex min-h-9 min-w-9 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold transition-colors',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3 space-y-2">
          <Link
            href="/"
            title={collapsed ? 'Home' : undefined}
            className={cn(
              'flex min-h-10 items-center gap-3 rounded-2xl px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
              collapsed && 'justify-center px-0'
            )}
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t('nav.home')}</span>}
          </Link>

          {!collapsed && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
              <p className="text-[11px] text-[var(--text-muted)]">{t('trust.mode')}</p>
              <p className="mt-0.5 font-mono font-bold text-[var(--text-primary)]">{paymentMode}</p>
            </div>
          )}

          {user && (
            <div className={cn('flex items-center gap-2.5 pt-1', collapsed && 'justify-center')}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--verified)] text-xs font-bold text-white">
                {user.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                      {user.fullName}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--text-muted)]">{user.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    aria-label={t('nav.signOut')}
                    title={t('nav.signOut')}
                    className="flex min-h-10 min-w-10 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--clay-text)] cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-20' : 'lg:pl-64')}>
        {/* Top Navigation Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-h-16 items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label={t('nav.menu')}
                onClick={() => setMobileOpen(true)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                {/* Breadcrumbs */}
                <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[11px] text-[var(--text-muted)] sm:flex">
                  {crumbs.map((c, idx) => (
                    <span key={c.href} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span aria-hidden="true">/</span>}
                      <Link href={c.href} className="hover:text-[var(--text-primary)] font-medium">
                        {c.label}
                      </Link>
                    </span>
                  ))}
                </nav>
                <div className="flex items-center gap-2.5">
                  <span className="truncate font-display text-base font-bold text-[var(--text-primary)]">
                    {pageTitle}
                  </span>
                  <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] xl:inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-[var(--verified-text)]" />
                    {t('trust.strip')} · <span className="font-mono">{paymentMode}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <LanguageSwitcher className="hidden md:inline-flex" />
              <ThemeToggle compact />

              {user && (
                <div ref={profileRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    aria-expanded={profileMenuOpen}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--verified)] text-[11px] font-bold text-white">
                      {user.fullName[0]?.toUpperCase() || 'U'}
                    </span>
                    <span className="hidden max-w-[110px] truncate sm:inline">{user.fullName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-lift)]">
                      <div className="border-b border-[var(--border-subtle)] px-3 py-2.5">
                        <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                          {user.fullName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                          {user.email}
                        </p>
                        <p className="mt-1 inline-block rounded-full bg-[var(--mint-wash)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--verified-text)]">
                          {user.role}
                        </p>
                      </div>
                      <Link
                        href={profileHref}
                        onClick={() => setProfileMenuOpen(false)}
                        className="mt-1 flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <UserCircle className="h-4 w-4" />
                        {user.role === 'ADMIN' ? 'Platform settings' : 'Account profile'}
                      </Link>
                      <button
                        type="button"
                        onClick={logout}
                        className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[var(--clay-text)] hover:bg-[var(--clay-soft)] cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('nav.signOut')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
            <button
              type="button"
              aria-label={t('nav.close')}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-[var(--ink)]/65"
            />
            <aside className="relative flex h-full w-72 flex-col justify-between overflow-y-auto bg-[var(--bg-surface)] p-4">
              <div>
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
                <nav className="mt-3 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          'flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold',
                          active
                            ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
              <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {t('trust.strip')} · <span className="font-mono">{paymentMode}</span>
                </p>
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
