import type { SessionRole } from './session';
import { hasPermission, type Permission } from './permissions';

export function homeFor(role: SessionRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'VENDOR') return '/vendor';
  return '/student';
}

/**
 * Accept only same-origin relative paths. Reject protocol-relative and scheme URLs.
 */
export function safeInternalPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  if (/[\x00-\x1f\\]/.test(value) || value.includes('://')) {
    return null;
  }
  const pathnameOnly = value.split('?')[0] || '/';
  if (pathnameOnly === '/login' || pathnameOnly === '/register') return null;
  return value;
}

export function canAccess(role: SessionRole, path: string): boolean {
  const pathname = path.split('?')[0] || '/';
  if (pathname === '/' || pathname.startsWith('/pay/') || pathname.startsWith('/receipt/') || pathname === '/wallet-consent') return true;
  const routePermissions: Array<[string, Permission]> = [
    ['/student', 'student:dashboard:read'],
    ['/vendor', 'vendor:dashboard:read'],
    ['/admin', 'admin:dashboard:read'],
    ['/demo', 'demo:run'],
  ];
  const match = routePermissions.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return match ? hasPermission(role, match[1]) : false;
}

export type AccessDecision =
  | { type: 'allow' }
  | { type: 'redirect'; to: string };

export function accessDecision(path: string, role: SessionRole | null): AccessDecision {
  const pathname = path.split('?')[0] || '/';
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPublic = pathname === '/' || isAuthPage || pathname.startsWith('/pay/') || pathname.startsWith('/receipt/') || pathname === '/wallet-consent';

  if (!role) {
    if (isPublic) return { type: 'allow' };
    const safeNext = safeInternalPath(path) ?? pathname;
    return {
      type: 'redirect',
      to: `/login?next=${encodeURIComponent(safeNext)}`,
    };
  }

  if (isAuthPage) {
    return { type: 'redirect', to: homeFor(role) };
  }

  if (canAccess(role, pathname)) return { type: 'allow' };
  return { type: 'redirect', to: `${homeFor(role)}?denied=1` };
}
