import { RoleRouteGuard } from '@/components/role-route-guard';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <RoleRouteGuard role="STUDENT">{children}</RoleRouteGuard>;
}
