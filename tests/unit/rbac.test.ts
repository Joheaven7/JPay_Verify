import { describe, expect, it } from 'vitest';
import { accessDecision, canAccess } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';
import { resolveAdminTab } from '@/lib/admin-tabs';
import { isDashboardNavigationActive } from '@/lib/dashboard-navigation';

describe('role access boundaries', () => {
  it('keeps student pages separate from vendor and admin pages', () => {
    expect(canAccess('STUDENT', '/student')).toBe(true);
    expect(canAccess('STUDENT', '/vendor')).toBe(false);
    expect(canAccess('STUDENT', '/admin')).toBe(false);
    expect(hasPermission('STUDENT', 'student:payments:read')).toBe(true);
    expect(hasPermission('STUDENT', 'admin:payments:monitor')).toBe(false);
  });

  it('keeps vendor pages separate from administrative operations', () => {
    expect(canAccess('VENDOR', '/vendor/counter')).toBe(true);
    expect(canAccess('VENDOR', '/admin')).toBe(false);
    expect(hasPermission('VENDOR', 'vendor:orders:manage')).toBe(true);
    expect(hasPermission('VENDOR', 'admin:providers:manage')).toBe(false);
  });

  it('keeps administrators within the admin dashboard and denies non-admin actions', () => {
    expect(canAccess('ADMIN', '/admin')).toBe(true);
    expect(canAccess('ADMIN', '/student')).toBe(false);
    expect(canAccess('ADMIN', '/vendor')).toBe(false);
    expect(hasPermission('ADMIN', 'admin:settings:manage')).toBe(true);
  });

  it('restricts protected pages while keeping payment links public', () => {
    expect(accessDecision('/student', null).type).toBe('redirect');
    expect(accessDecision('/admin', 'VENDOR').type).toBe('redirect');
    expect(accessDecision('/pay/capability-token-example', null).type).toBe('allow');
    expect(accessDecision('/receipt/capability-token-example', null).type).toBe('allow');
  });
});

describe('admin dashboard URL state', () => {
  it('resolves every supported section from the URL', () => {
    for (const tab of ['overview', 'users', 'vendors', 'orders', 'verification', 'audit', 'providers']) {
      expect(resolveAdminTab(tab).tab).toBe(tab);
      expect(resolveAdminTab(tab).redirectTo).toBeNull();
    }
  });

  it('preserves a default overview and safely canonicalizes legacy or unknown tabs', () => {
    expect(resolveAdminTab(null)).toEqual({ tab: 'overview', redirectTo: null });
    expect(resolveAdminTab('logs')).toEqual({ tab: 'verification', redirectTo: '/admin?tab=verification' });
    expect(resolveAdminTab('unexpected')).toEqual({ tab: 'overview', redirectTo: '/admin?tab=overview' });
  });
});

describe('role-specific sidebar targets', () => {
  it('activates the student section from its hash and distinguishes receipt filters', () => {
    const target = (href: string, hash: string, view: string | null = null) =>
      isDashboardNavigationActive({ role: 'STUDENT', pathname: '/student', href, tab: null, view, hash });
    expect(target('/student#make-payment', '#make-payment')).toBe(true);
    expect(target('/student?view=receipts#receipts', '#receipts', 'receipts')).toBe(true);
    expect(target('/student?view=history#history', '#receipts', 'receipts')).toBe(false);
    expect(target('/student#overview', '')).toBe(true);
  });

  it('activates vendor sections and the separate counter route correctly', () => {
    const target = (pathname: string, href: string, hash = '') =>
      isDashboardNavigationActive({ role: 'VENDOR', pathname, href, tab: null, view: null, hash });
    expect(target('/vendor', '/vendor#qr', '#qr')).toBe(true);
    expect(target('/vendor', '/vendor#incoming', '#qr')).toBe(false);
    expect(target('/vendor/counter', '/vendor/counter')).toBe(true);
    expect(target('/vendor', '/vendor/counter')).toBe(false);
  });

  it('uses the selected admin tab for its active item, including demo route', () => {
    const target = (pathname: string, href: string, tab: string | null) =>
      isDashboardNavigationActive({ role: 'ADMIN', pathname, href, tab, view: null, hash: '' });
    expect(target('/admin', '/admin?tab=users', 'users')).toBe(true);
    expect(target('/admin', '/admin?tab=orders', 'users')).toBe(false);
    expect(target('/admin', '/admin?tab=overview', null)).toBe(true);
    expect(target('/demo', '/demo', null)).toBe(true);
  });
});
