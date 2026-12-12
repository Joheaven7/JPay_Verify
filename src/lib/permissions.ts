import type { SessionRole } from './session';

export type Permission =
  | 'student:dashboard:read'
  | 'student:wallets:manage'
  | 'student:payments:read'
  | 'student:reports:read'
  | 'vendor:dashboard:read'
  | 'vendor:orders:manage'
  | 'vendor:payments:read'
  | 'vendor:qr:manage'
  | 'vendor:reports:read'
  | 'admin:dashboard:read'
  | 'admin:payments:monitor'
  | 'admin:providers:manage'
  | 'admin:users:manage'
  | 'admin:settings:manage'
  | 'admin:reports:read'
  | 'demo:run';

const ROLE_PERMISSIONS: Record<SessionRole, readonly Permission[]> = {
  STUDENT: ['student:dashboard:read', 'student:wallets:manage', 'student:payments:read', 'student:reports:read'],
  VENDOR: ['vendor:dashboard:read', 'vendor:orders:manage', 'vendor:payments:read', 'vendor:qr:manage', 'vendor:reports:read'],
  ADMIN: [
    'admin:dashboard:read', 'admin:payments:monitor', 'admin:providers:manage',
    'admin:users:manage', 'admin:settings:manage', 'admin:reports:read', 'demo:run',
  ],
};

export function hasPermission(role: SessionRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsFor(role: SessionRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}
