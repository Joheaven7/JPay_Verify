import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  prisma: { paymentRequest: { findUnique: vi.fn() } },
}));

import { prisma } from '@/lib/prisma';
import { validatePaymentCapability } from '@/lib/guest-checkout';

const findUnique = vi.mocked(prisma.paymentRequest.findUnique);

describe('guest checkout capability', () => {
  beforeEach(() => findUnique.mockReset());

  it('accepts a valid token only for its unexpired order', async () => {
    findUnique.mockResolvedValue({
      orderId: 'order-1',
      expiresAt: new Date(Date.now() + 60_000),
      order: { expiresAt: new Date(Date.now() + 60_000), status: 'AWAITING_PAYMENT' },
    } as never);
    await expect(validatePaymentCapability('a'.repeat(24), 'order-1')).resolves.toBe(true);
    await expect(validatePaymentCapability('a'.repeat(24), 'order-2')).resolves.toBe(false);
  });

  it('rejects missing, malformed, expired, and terminal payment requests', async () => {
    await expect(validatePaymentCapability(null, 'order-1')).resolves.toBe(false);
    await expect(validatePaymentCapability('short', 'order-1')).resolves.toBe(false);
    findUnique.mockResolvedValue({
      orderId: 'order-1',
      expiresAt: new Date(Date.now() - 1),
      order: { expiresAt: new Date(Date.now() + 60_000), status: 'AWAITING_PAYMENT' },
    } as never);
    await expect(validatePaymentCapability('b'.repeat(24), 'order-1')).resolves.toBe(false);
    findUnique.mockResolvedValue({
      orderId: 'order-1',
      expiresAt: new Date(Date.now() + 60_000),
      order: { expiresAt: new Date(Date.now() + 60_000), status: 'PAID' },
    } as never);
    await expect(validatePaymentCapability('c'.repeat(24), 'order-1')).resolves.toBe(false);
  });
});
