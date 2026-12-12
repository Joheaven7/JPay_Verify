import { NextResponse } from 'next/server';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const paymentRequest = await prisma.paymentRequest.findUnique({
    where: { token },
    include: {
      order: {
        include: {
          vendor: {
            select: {
              id: true,
              businessName: true,
              category: true,
              campusLocation: true,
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
            },
          },
          incomingPayments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              openPaymentsResourceId: true,
              incomingAmountMinor: true,
              receivedAmountMinor: true,
              assetCode: true,
              assetScale: true,
              completed: true,
            },
          },
          quotes: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              openPaymentsQuoteId: true,
              debitAmountMinor: true,
              debitAssetCode: true,
              debitAssetScale: true,
              receiveAmountMinor: true,
              receiveAssetCode: true,
              receiveAssetScale: true,
              feeAmountMinor: true,
              exchangeRateDisplay: true,
              expiresAt: true,
              status: true,
              senderWallet: {
                select: {
                  paymentPointer: true,
                  providerName: true,
                },
              },
            },
          },
          verificationAttempts: {
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
              id: true,
              outcome: true,
              observedAmountMinor: true,
              expectedAmountMinor: true,
              vendorMatched: true,
              resourceMatched: true,
              notPreviouslyConsumed: true,
              notExpired: true,
              incomingCompleted: true,
              createdAt: true,
            },
          },
          verificationLogs: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              step: true,
              status: true,
              message: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!paymentRequest) {
    return NextResponse.json(
      { error: 'Payment request not found' },
      { status: 404 }
    );
  }

  await prisma.paymentRequest.update({
    where: { id: paymentRequest.id },
    data: { scanCount: { increment: 1 } },
  });

  if (
    paymentRequest.order.expiresAt.getTime() <= Date.now() &&
    paymentRequest.order.status !== 'PAID' &&
    paymentRequest.order.status !== 'EXPIRED'
  ) {
    await prisma.order.update({
      where: { id: paymentRequest.order.id },
      data: { status: 'EXPIRED' },
    });
    paymentRequest.order.status = 'EXPIRED';
  }

  return NextResponse.json({
    paymentRequest: serializeBigInt(paymentRequest),
  });
}
