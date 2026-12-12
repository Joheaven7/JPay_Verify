import bcrypt from 'bcryptjs';
import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';
import { UserRole } from '@prisma/client';
import { hasPermission, type Permission } from './permissions';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from './session';

export {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  const production = process.env.NODE_ENV === 'production';
  if (production && !process.env.APP_URL?.startsWith('https://')) {
    throw new AuthError('Production APP_URL must use HTTPS', 500);
  }
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: production,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(
  req?: NextRequest
): Promise<SessionPayload | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const authHeader = req.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getAuthenticatedUser(req?: NextRequest) {
  const session = await getSession(req);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: {
      studentProfile: {
        include: { defaultWallet: true },
      },
      vendors: {
        include: {
          wallets: { include: { walletAddress: true } },
        },
      },
    },
  });
  if (!user || !user.isActive) return null;
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(
  req?: NextRequest,
  allowedRoles?: UserRole[]
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    throw new AuthError('Authentication required', 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError(
      `Forbidden: requires role ${allowedRoles.join(' or ')}`,
      403
    );
  }
  return user;
}

export async function requirePermission(req: NextRequest | undefined, permission: Permission) {
  const user = await requireAuth(req);
  if (!hasPermission(user.role, permission)) {
    throw new AuthError(`Forbidden: missing permission ${permission}`, 403);
  }
  return user;
}

/**
 * CSRF / Origin check for state-changing requests.
 */
export async function assertSameOrigin(req: NextRequest): Promise<void> {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return;
  }
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin) {
    // Allow non-browser API clients (curl, vitest, server-to-server) when Origin is omitted
    return;
  }
  try {
    const originHost = new URL(origin).host;
    if (host && originHost !== host) {
      throw new AuthError('Cross-origin request blocked (CSRF protection)', 403);
    }
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError('Invalid Origin header', 403);
  }
}

export function getRequestOrigin(req: NextRequest): string {
  const configured = process.env.APP_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      throw new AuthError('APP_URL must be a valid absolute URL', 500);
    }
  }
  if (process.env.NODE_ENV === 'production') {
    throw new AuthError('APP_URL must be configured in production', 500);
  }
  return req.nextUrl.origin;
}

export async function getRequestMeta(req?: NextRequest) {
  if (req) {
    return {
      ipAddress:
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        '127.0.0.1',
      userAgent: req.headers.get('user-agent') || 'unknown',
    };
  }
  const hdrs = await headers();
  return {
    ipAddress:
      hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      hdrs.get('x-real-ip') ||
      '127.0.0.1',
    userAgent: hdrs.get('user-agent') || 'unknown',
  };
}
