import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { SessionRole } from '@/lib/session';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';
import { homeFor } from '@/lib/access';

export async function RoleRouteGuard({
  role,
  children,
}: {
  role: SessionRole;
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/${role.toLowerCase()}`)}`);
  }

  if (session.role !== role) {
    redirect(`${homeFor(session.role)}?denied=1`);
  }

  return children;
}
