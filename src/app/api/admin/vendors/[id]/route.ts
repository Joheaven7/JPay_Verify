import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, ['ADMIN']);
    const { id } = await context.params;

    const vendor = await prisma.vendor.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, email: true, fullName: true, isActive: true } },
        wallets: {
          include: {
            walletAddress: {
              select: {
                id: true,
                paymentPointer: true,
                providerName: true,
                assetCode: true,
                isSimulated: true,
              },
            },
          },
        },
        products: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            orderReference: true,
            title: true,
            displayAmountMinor: true,
            displayCurrency: true,
            displayScale: true,
            status: true,
            createdAt: true,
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
