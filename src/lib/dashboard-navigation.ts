export type DashboardRole = 'STUDENT' | 'VENDOR' | 'ADMIN';

export function isDashboardNavigationActive(params: {
  role: DashboardRole;
  pathname: string;
  href: string;
  tab: string | null;
  view: string | null;
  hash: string;
}): boolean {
  const target = new URL(params.href, 'https://jpay.invalid');
  if (target.pathname !== params.pathname) return false;

  if (params.role === 'ADMIN') {
    const tab = target.searchParams.get('tab');
    return tab ? (params.tab || 'overview') === tab : true;
  }

  const targetView = target.searchParams.get('view');
  if (targetView && params.view !== targetView) return false;
  const targetHash = target.hash;
  if (targetHash) return params.hash === targetHash || (targetHash === '#overview' && !params.hash);
  return !params.hash;
}
