import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE_NAME = 'jimmapay_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type SessionRole = 'STUDENT' | 'VENDOR' | 'ADMIN';

export interface SessionPayload {
  sub: string;
  email: string;
  fullName: string;
  role: SessionRole;
  iat?: number;
  exp?: number;
}

const ROLES: SessionRole[] = ['STUDENT', 'VENDOR', 'ADMIN'];

export function getSessionSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be configured with at least 32 characters');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: Omit<SessionPayload, 'iat' | 'exp'>
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSessionSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey());
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.role !== 'string' ||
      !ROLES.includes(payload.role as SessionRole)
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      fullName: String(payload.fullName ?? ''),
      role: payload.role as SessionRole,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
