import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

const schema = z.object({ paymentPointer: z.string().trim().min(3).max(512) });

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['STUDENT']);
    const rate = checkRateLimit(`student-wallet-connect:${user.id}`, 10, 60 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many wallet discovery attempts' }, {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      });
    }
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Enter a valid payment pointer or wallet URL' }, { status: 400 });
    }

    const mode = await getActivePaymentMode();
    const discovered = await getPaymentAdapter(mode).discoverWalletAddress(parsed.data.paymentPointer);
    const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
    if (!profile) return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });

    const wallet = await prisma.$transaction(async (tx) => {
      const saved = await tx.walletAddress.upsert({
        where: { walletAddressUrl: discovered.id },
        update: {
          paymentPointer: discovered.paymentPointer,
          providerName: discovered.providerName,
          assetCode: discovered.assetCode,
          assetScale: discovered.assetScale,
          authServerUrl: discovered.authServer,
          resourceServerUrl: discovered.resourceServer,
          publicName: discovered.publicName ?? null,
          isSimulated: discovered.isSimulated,
          lastDiscoveredAt: new Date(),
        },
        create: {
          paymentPointer: discovered.paymentPointer,
          walletAddressUrl: discovered.id,
          providerName: discovered.providerName,
          assetCode: discovered.assetCode,
          assetScale: discovered.assetScale,
          authServerUrl: discovered.authServer,
          resourceServerUrl: discovered.resourceServer,
          publicName: discovered.publicName ?? null,
          isSimulated: discovered.isSimulated,
        },
        select: {
          id: true,
          paymentPointer: true,
          providerName: true,
          assetCode: true,
          assetScale: true,
          publicName: true,
          isSimulated: true,
        },
      });
      await tx.studentProfile.update({
        where: { userId: user.id },
        data: { defaultWalletId: saved.id },
      });
      return saved;
    });

    return NextResponse.json({ wallet, authorization: 'A separate provider grant is required for each payment.' });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Wallet connection failed' }, { status });
  }
}
