import { describe, expect, it } from 'vitest';
import { accessDecision, canAccess } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';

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
