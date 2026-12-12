export const ADMIN_ROUTES = [
  'overview',
  'users',
  'vendors',
  'payments',
  'verifications',
  'audit',
  'providers',
  'settings',
] as const;

export type AdminRoute = (typeof ADMIN_ROUTES)[number];

const LEGACY_TABS: Record<string, AdminRoute> = {
  overview: 'overview',
  users: 'users',
  vendors: 'vendors',
  orders: 'payments',
  verification: 'verifications',
  logs: 'verifications',
  audit: 'audit',
  providers: 'providers',
};

export function adminRouteFromPath(pathname: string): AdminRoute {
  const segment = pathname.split('/').filter(Boolean)[1];
  return ADMIN_ROUTES.includes(segment as AdminRoute)
    ? (segment as AdminRoute)
    : 'overview';
}

export function legacyAdminTabPath(value: string | null): string | null {
  if (value === null) return null;
  const route = LEGACY_TABS[value];
  return route ? (route === 'overview' ? '/admin' : `/admin/${route}`) : '/admin';
}
