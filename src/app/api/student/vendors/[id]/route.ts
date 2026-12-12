import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, ['STUDENT', 'ADMIN']);
    const { id } = await context.params;

    const vendor = await prisma.vendor.findFirst({
      where: { id, status: 'APPROVED' },
      select: {
        id: true,
        businessName: true,
        category: true,
        campusLocation: true,
        description: true,
        status: true,
        settlementLabel: true,
        wallets: {
          select: {
            isPrimary: true,
            walletAddress: {
              select: {
                paymentPointer: true,
                providerName: true,
                assetCode: true,
                assetScale: true,
                isSimulated: true,
              },
            },
          },
        },
        products: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            description: true,
            priceMinor: true,
            assetCode: true,
            assetScale: true,
          },
        },
        orders: {
          where: {
            status: { in: ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED'] },
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: 'desc' },
          take: 15,
          select: {
            id: true,
            orderReference: true,
            title: true,
            description: true,
            displayAmountMinor: true,
            displayCurrency: true,
            displayScale: true,
            status: true,
            expiresAt: true,
            paymentRequests: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { token: true, paymentUrl: true },
            },
          },
        },
      },
    });

    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    return NextResponse.json({ vendor: serializeBigInt(vendor) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load vendor' },
      { status }
    );
  }
}
