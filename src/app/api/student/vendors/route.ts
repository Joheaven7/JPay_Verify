import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, ['STUDENT', 'ADMIN']);
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q')?.trim() || '';
    const category = searchParams.get('category')?.trim() || '';

    const vendors = await prisma.vendor.findMany({
      where: {
        status: 'APPROVED',
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { businessName: { contains: q, mode: 'insensitive' } },
                { campusLocation: { contains: q, mode: 'insensitive' } },
                { category: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        businessName: true,
        category: true,
        campusLocation: true,
        description: true,
        status: true,
        settlementLabel: true,
        wallets: {
          where: { isPrimary: true },
          select: {
            walletAddress: {
              select: {
                paymentPointer: true,
                providerName: true,
                assetCode: true,
              },
            },
          },
        },
        orders: {
          where: {
            status: { in: ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED'] },
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        },
      },
      orderBy: { businessName: 'asc' },
    });

    const categories = Array.from(new Set(vendors.map((v) => v.category))).sort();

    return NextResponse.json(
      serializeBigInt({
        vendors: vendors.map((v) => ({
          ...v,
          openOrderCount: v.orders.length,
          orders: undefined,
        })),
        categories,
      })
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load vendors' },
      { status }
    );
  }
}
