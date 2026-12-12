import { NextResponse, type NextRequest } from 'next/server';
import { accessDecision } from '@/lib/access';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const decision = accessDecision(`${pathname}${search}`, session?.role ?? null);

  if (decision.type === 'allow') {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  const target = new URL(decision.to, req.url);
  url.pathname = target.pathname;
  url.search = target.search;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|twitter-image|robots.txt|sitemap.xml|photos|demo/.*\\.(?:mp4|vtt|webm|png|jpg)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|vtt|webm)$).*)',
  ],
};
