/** Match a leaf route exactly and keep a non-root parent active on nested pages. */
export function isDashboardNavigationActive({
  pathname,
  href,
  roleRoot,
}: {
  pathname: string;
  href: string;
  roleRoot: string;
}): boolean {
  const target = new URL(href, 'https://jpay.invalid');
  if (target.pathname === pathname) return true;
  if (target.pathname === roleRoot || target.pathname === '/') return false;
  return pathname.startsWith(`${target.pathname}/`);
}
