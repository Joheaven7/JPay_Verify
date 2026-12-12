export const ADMIN_TABS = [
  'overview',
  'users',
  'vendors',
  'orders',
  'verification',
  'audit',
  'providers',
] as const;

export type AdminTab = (typeof ADMIN_TABS)[number];

export function resolveAdminTab(value: string | null): {
  tab: AdminTab;
  redirectTo: string | null;
} {
  if (value === null) return { tab: 'overview', redirectTo: null };
  if (value === 'logs') return { tab: 'verification', redirectTo: '/admin?tab=verification' };
  if ((ADMIN_TABS as readonly string[]).includes(value)) {
    return { tab: value as AdminTab, redirectTo: null };
  }
  return { tab: 'overview', redirectTo: '/admin?tab=overview' };
}
