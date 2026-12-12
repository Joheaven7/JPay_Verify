import type { SessionRole } from './session';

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
  if (pathname === '/') return true;

  if (role === 'ADMIN') {
    return (
      pathname === '/admin' ||
      pathname.startsWith('/admin/') ||
      pathname === '/demo' ||
      pathname.startsWith('/demo/') ||
      pathname.startsWith('/receipt/')
    );
  }

  if (role === 'VENDOR') {
    return (
      pathname === '/vendor' ||
      pathname.startsWith('/vendor/') ||
      pathname.startsWith('/receipt/')
    );
  }

  return (
    pathname === '/student' ||
    pathname.startsWith('/student/') ||
    pathname.startsWith('/pay/') ||
    pathname.startsWith('/checkout/') ||
    pathname === '/wallet-consent' ||
    pathname.startsWith('/receipt/')
  );
}

export type AccessDecision =
  | { type: 'allow' }
  | { type: 'redirect'; to: string };

export function accessDecision(path: string, role: SessionRole | null): AccessDecision {
  const pathname = path.split('?')[0] || '/';
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPublic = pathname === '/' || isAuthPage || pathname.startsWith('/checkout/');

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
