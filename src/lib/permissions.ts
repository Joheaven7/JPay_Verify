import type { SessionRole } from './session';

export type Permission =
  | 'student:dashboard:read'
  | 'student:wallets:manage'
  | 'student:payments:read'
  | 'vendor:dashboard:read'
  | 'vendor:orders:manage'
  | 'vendor:payments:read'
  | 'vendor:qr:manage'
  | 'admin:dashboard:read'
  | 'admin:payments:monitor'
  | 'admin:providers:manage'
  | 'admin:users:manage'
  | 'admin:settings:manage'
  | 'demo:run';

const ROLE_PERMISSIONS: Record<SessionRole, readonly Permission[]> = {
  STUDENT: ['student:dashboard:read', 'student:wallets:manage', 'student:payments:read'],
  VENDOR: ['vendor:dashboard:read', 'vendor:orders:manage', 'vendor:payments:read', 'vendor:qr:manage'],
  ADMIN: [
    'admin:dashboard:read', 'admin:payments:monitor', 'admin:providers:manage',
    'admin:users:manage', 'admin:settings:manage', 'demo:run',
  ],
};

export function hasPermission(role: SessionRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsFor(role: SessionRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}
