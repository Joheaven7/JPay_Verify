import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

const connectWalletSchema = z.object({
  paymentPointer: z.string().min(3),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req, ['STUDENT', 'ADMIN']);
    const wallets = await prisma.walletAddress.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        paymentPointer: true,
        walletAddressUrl: true,
        providerName: true,
        assetCode: true,
        assetScale: true,
        publicName: true,
        isSimulated: true,
        lastDiscoveredAt: true,
      },
    });
    return NextResponse.json({
      defaultWalletId: user.studentProfile?.defaultWalletId ?? null,
      defaultWallet: user.studentProfile?.defaultWallet
        ? serializeBigInt({
            id: user.studentProfile.defaultWallet.id,
            paymentPointer: user.studentProfile.defaultWallet.paymentPointer,
            providerName: user.studentProfile.defaultWallet.providerName,
            assetCode: user.studentProfile.defaultWallet.assetCode,
            isSimulated: user.studentProfile.defaultWallet.isSimulated,
          })
        : null,
      availableWallets: serializeBigInt(wallets),
    });
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load wallets' },
      { status }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['STUDENT']);
    const meta = await getRequestMeta(req);

    if (!user.studentProfile) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = connectWalletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Enter a valid Open Payments wallet pointer or URL' },
        { status: 400 }
      );
    }

    const mode = await getActivePaymentMode();
    const adapter = getPaymentAdapter(mode);
    const discovered = await adapter.discoverWalletAddress(parsed.data.paymentPointer);

    const saved = await prisma.$transaction(async (tx) => {
      const wallet = await tx.walletAddress.upsert({
        where: { walletAddressUrl: discovered.id },
        update: {
          paymentPointer: discovered.paymentPointer,
          assetCode: discovered.assetCode,
          assetScale: discovered.assetScale,
          authServerUrl: discovered.authServer,
          resourceServerUrl: discovered.resourceServer,
          publicName: discovered.publicName ?? null,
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
      });

      await tx.studentProfile.update({
        where: { userId: user.id },
        data: { defaultWalletId: wallet.id },
      });

      await recordAuditLog(
        {
          actorUserId: user.id,
          actorRole: user.role,
          action: 'STUDENT_WALLET_CONNECTED',
          entityType: 'WalletAddress',
          entityId: wallet.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { paymentPointer: wallet.paymentPointer },
        },
        tx
      );

      return wallet;
    });

    return NextResponse.json({
      wallet: serializeBigInt({
        id: saved.id,
        paymentPointer: saved.paymentPointer,
        providerName: saved.providerName,
        assetCode: saved.assetCode,
        isSimulated: saved.isSimulated,
      }),
    });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Wallet connection failed' },
      { status }
    );
  }
}
