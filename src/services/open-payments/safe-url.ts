import dns from 'node:dns/promises';
import net from 'node:net';
import { AsyncLocalStorage } from 'node:async_hooks';

const guardedRequest = new AsyncLocalStorage<boolean>();
const originalFetch = globalThis.fetch.bind(globalThis);

// The Open Payments SDK uses ky with the process fetch implementation. Scope
// this guard to SDK calls, deny redirects, and leave ordinary application fetches
// untouched. This prevents a public wallet endpoint from redirecting SDK traffic
// to an internal destination.
globalThis.fetch = async (input, init) => {
  if (!guardedRequest.getStore()) return originalFetch(input, init);
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  await assertSafeOpenPaymentsUrl(rawUrl);
  const response = await originalFetch(input, { ...init, redirect: 'manual' });
  if (response.status >= 300 && response.status < 400) {
    throw new Error('Open Payments endpoints must not redirect requests');
  }
  return response;
};

export function withSafeOpenPaymentsNetwork<T>(operation: () => Promise<T>): Promise<T> {
  return guardedRequest.run(true, operation);
}

function isPrivateIpv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some((part) => part < 0 || part > 255)) return true;
  const [a, b] = octets;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19));
}

function isPrivateAddress(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0];
  if (net.isIPv4(normalized)) return isPrivateIpv4(normalized);
  if (!net.isIPv6(normalized)) return true;
  if (normalized === '::' || normalized === '::1' || normalized.startsWith('fc') ||
      normalized.startsWith('fd') || normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') || normalized.startsWith('fea') ||
      normalized.startsWith('feb') || normalized.startsWith('ff')) return true;
  const mapped = normalized.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateIpv4(mapped[1]) : false;
}

/** Check an Open Payments endpoint before the server-side SDK contacts it. */
export async function assertSafeOpenPaymentsUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Invalid Open Payments URL');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new Error('Open Payments endpoints must be credential-free HTTPS URLs');
  }

  const trustedOrigins = new Set(
    (process.env.OPEN_PAYMENTS_TRUSTED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => {
        try { return new URL(origin).origin; } catch { return ''; }
      })
  );
  if (trustedOrigins.has(url.origin)) return url;

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowedHosts = (process.env.OPEN_PAYMENTS_ALLOWED_HOSTS || '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  if (process.env.NODE_ENV === 'production' && allowedHosts.length === 0) {
    throw new Error('OPEN_PAYMENTS_ALLOWED_HOSTS must list approved provider hosts in production');
  }
  if (allowedHosts.length > 0 && !allowedHosts.includes(hostname)) {
    throw new Error('Open Payments host is not on the configured provider allowlist');
  }
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private or local Open Payments destinations are not allowed');
  }

  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new Error('Private IP destinations are not allowed');
    return url;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error('Open Payments host could not be resolved');
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error('Open Payments host resolves to a private or unsafe IP address');
  }
  return url;
}
