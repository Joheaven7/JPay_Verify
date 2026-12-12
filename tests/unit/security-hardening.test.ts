import { afterEach, describe, expect, it } from 'vitest';
import { decryptCredential, encryptCredential } from '@/lib/credential-crypto';
import { serializeBigInt } from '@/lib/money';
import { getSessionSecretKey } from '@/lib/session';
import { assertSafeOpenPaymentsUrl } from '@/services/open-payments/safe-url';
import { verifyRafikiWebhookSignature } from '@/services/webhook-service';

describe('credential and API response protections', () => {
  const originalSecret = process.env.SESSION_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalSecret;
  });

  it('encrypts credentials with authenticated encryption', () => {
    const encrypted = encryptCredential('provider-access-token');
    expect(encrypted).toMatch(/^enc:v1:/);
    expect(encrypted).not.toContain('provider-access-token');
    expect(decryptCredential(encrypted)).toBe('provider-access-token');
  });

  it('rejects modified or legacy plaintext credentials', () => {
    const encrypted = encryptCredential('provider-access-token')!;
    expect(() => decryptCredential(`${encrypted.slice(0, -2)}xx`)).toThrow();
    expect(() => decryptCredential('legacy-plaintext')).toThrow(/migration/i);
  });

  it('strips grant credentials from nested JSON API payloads', () => {
    const response = serializeBigInt({
      amount: 12n,
      incoming: { accessTokenEncrypted: 'enc:v1:secret' },
      session: { continueToken: 'secret', continueUri: 'https://wallet/secret', nonce: 'nonce', accessToken: 'secret', rawGrantResponse: { token: 'secret' } },
    });
    expect(response).toEqual({ amount: '12', incoming: {}, session: {} });
  });

  it('fails closed when the session secret is missing or too short', () => {
    process.env.SESSION_SECRET = 'short';
    expect(() => getSessionSecretKey()).toThrow(/SESSION_SECRET/);
  });

  it('rejects insecure wallet endpoints and private destinations', async () => {
    await expect(assertSafeOpenPaymentsUrl('http://wallet.example/alice')).rejects.toThrow(/HTTPS/);
    await expect(assertSafeOpenPaymentsUrl('https://127.0.0.1/wallet')).rejects.toThrow(/Private IP/);
    await expect(assertSafeOpenPaymentsUrl('https://localhost/wallet')).rejects.toThrow(/Private or local/);
  });

  it('rejects malformed, non-hex, and stale webhook signatures', () => {
    const secret = 'unit-test-webhook-secret';
    expect(verifyRafikiWebhookSignature({
      rawBody: '{}',
      secret,
      signatureHeader: `t=NaN, v1=${'a'.repeat(64)}`,
    }).valid).toBe(false);
    expect(verifyRafikiWebhookSignature({
      rawBody: '{}',
      secret,
      signatureHeader: `t=1, v1=${'z'.repeat(64)}`,
    }).valid).toBe(false);
    expect(verifyRafikiWebhookSignature({
      rawBody: '{}',
      secret,
      signatureHeader: `t=1, v1=${'a'.repeat(64)}`,
    }).reason).toMatch(/outside tolerance/i);
  });
});
