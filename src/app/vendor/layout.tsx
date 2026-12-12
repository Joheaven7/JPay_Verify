import { RoleRouteGuard } from '@/components/role-route-guard';

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return <RoleRouteGuard role="VENDOR">{children}</RoleRouteGuard>;
}
