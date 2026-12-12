import { prisma } from './prisma';
import { getAuthenticatedUser } from './auth';
import type { NextRequest } from 'next/server';

export async function checkoutActor(req: NextRequest, token: unknown, orderId: string) {
  if (!(await validatePaymentCapability(token, orderId))) return null;
  const user = await getAuthenticatedUser(req);
  if (user?.role === 'STUDENT') {
    return { user, studentUserId: user.id };
  }
  return { user, studentUserId: undefined };
}

export async function validatePaymentCapability(token: unknown, orderId: string) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 128) return false;
  const request = await prisma.paymentRequest.findUnique({
    where: { token },
    select: { orderId: true, expiresAt: true, order: { select: { expiresAt: true, status: true } } },
  });
  return Boolean(
    request && request.orderId === orderId &&
    request.expiresAt.getTime() > Date.now() &&
    request.order.expiresAt.getTime() > Date.now() &&
    request.order.status !== 'PAID' && request.order.status !== 'EXPIRED'
  );
}

export async function getPaidReceiptByCapability(token: string) {
  const request = await prisma.paymentRequest.findUnique({
    where: { token },
    select: { orderId: true },
  });
  if (!request) return null;
  const order = await getReceiptDetail(request.orderId);
  if (!order || order.status !== 'PAID' || !order.paidAt) return null;
  return order;
}

export async function getReceiptDetail(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true, orderReference: true, title: true, description: true,
      displayAmountMinor: true, displayCurrency: true, displayScale: true,
      settlementAmountMinor: true, settlementAssetCode: true, settlementAssetScale: true,
      status: true, paymentMode: true, paidAt: true, createdAt: true,
      vendor: { select: { businessName: true, campusLocation: true, wallets: {
        where: { isPrimary: true }, select: { isPrimary: true, walletAddress: { select: { paymentPointer: true, providerName: true } } },
      } } },
      incomingPayments: { orderBy: { createdAt: 'desc' }, take: 1, select: {
        openPaymentsResourceId: true, receivedAmountMinor: true, assetCode: true, assetScale: true,
        completed: true, walletAddress: { select: { paymentPointer: true } },
      } },
    },
  });
}
