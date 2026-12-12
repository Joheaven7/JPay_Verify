import { describe, expect, it } from 'vitest';
import { accessDecision, canAccess } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';
import { adminRouteFromPath, legacyAdminTabPath } from '@/lib/admin-tabs';
import { isDashboardNavigationActive } from '@/lib/dashboard-navigation';

describe('role access boundaries', () => {
  it('keeps student pages separate from vendor and admin pages', () => {
    expect(canAccess('STUDENT', '/student')).toBe(true);
    expect(canAccess('STUDENT', '/student/receipts')).toBe(true);
    expect(canAccess('STUDENT', '/vendor')).toBe(false);
    expect(canAccess('STUDENT', '/admin')).toBe(false);
    expect(hasPermission('STUDENT', 'student:payments:read')).toBe(true);
    expect(hasPermission('STUDENT', 'admin:payments:monitor')).toBe(false);
  });

  it('keeps vendor pages separate from administrative operations', () => {
    expect(canAccess('VENDOR', '/vendor/counter')).toBe(true);
    expect(canAccess('VENDOR', '/vendor/transactions')).toBe(true);
    expect(canAccess('VENDOR', '/admin')).toBe(false);
    expect(hasPermission('VENDOR', 'vendor:orders:manage')).toBe(true);
    expect(hasPermission('VENDOR', 'admin:providers:manage')).toBe(false);
  });

  it('keeps administrators within the admin dashboard and denies non-admin actions', () => {
    expect(canAccess('ADMIN', '/admin')).toBe(true);
    expect(canAccess('ADMIN', '/admin/settings')).toBe(true);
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

describe('admin dashboard routes', () => {
  it('resolves supported pages from their pathnames', () => {
    for (const route of ['overview', 'users', 'vendors', 'payments', 'verifications', 'audit', 'providers', 'settings']) {
      const pathname = route === 'overview' ? '/admin' : `/admin/${route}`;
      expect(adminRouteFromPath(pathname)).toBe(route);
    }
  });

  it('redirects legacy tab URLs to their dedicated pages', () => {
    expect(legacyAdminTabPath('users')).toBe('/admin/users');
    expect(legacyAdminTabPath('orders')).toBe('/admin/payments');
    expect(legacyAdminTabPath('verification')).toBe('/admin/verifications');
    expect(legacyAdminTabPath('logs')).toBe('/admin/verifications');
    expect(legacyAdminTabPath('unexpected')).toBe('/admin');
    expect(legacyAdminTabPath(null)).toBeNull();
  });
});

describe('dedicated dashboard navigation URLs', () => {
  it('marks only the current role root or matching nested page active', () => {
    expect(isDashboardNavigationActive({ pathname: '/vendor/orders', href: '/vendor', roleRoot: '/vendor' })).toBe(false);
    expect(isDashboardNavigationActive({ pathname: '/vendor/orders', href: '/vendor/orders', roleRoot: '/vendor' })).toBe(true);
    expect(isDashboardNavigationActive({ pathname: '/admin/users/42', href: '/admin/users', roleRoot: '/admin' })).toBe(true);
    expect(isDashboardNavigationActive({ pathname: '/student/receipts', href: '/student/transactions', roleRoot: '/student' })).toBe(false);
  });
});
