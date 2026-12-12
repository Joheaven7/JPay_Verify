import { RoleRouteGuard } from '@/components/role-route-guard';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RoleRouteGuard role="ADMIN">{children}</RoleRouteGuard>;
}
