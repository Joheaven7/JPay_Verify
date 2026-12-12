import { NextRequest, NextResponse } from 'next/server';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;

    const order = await prisma.order.findUnique({
      where: { id },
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
              select: {
                isPrimary: true,
                walletAddress: {
                  select: {
                    paymentPointer: true,
                    walletAddressUrl: true,
                    providerName: true,
                    assetCode: true,
                    assetScale: true,
                  },
                },
              },
            },
          },
        },
        studentUser: {
          select: {
            id: true,
            fullName: true,
            email: true,
            studentProfile: {
              select: {
                studentIdNumber: true,
                department: true,
                campus: true,
              },
            },
          },
        },
        paymentRequests: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            token: true,
            paymentUrl: true,
            expiresAt: true,
            isActive: true,
            scanCount: true,
            createdAt: true,
          },
        },
        incomingPayments: {
          select: {
            id: true,
            openPaymentsResourceId: true,
            resourceServerUrl: true,
            incomingAmountMinor: true,
            receivedAmountMinor: true,
            assetCode: true,
            assetScale: true,
            completed: true,
            expiresAt: true,
            externalRef: true,
            lastCheckedAt: true,
            createdAt: true,
            walletAddress: {
              select: {
                paymentPointer: true,
                providerName: true,
              },
            },
          },
        },
        quotes: {
          orderBy: { createdAt: 'desc' },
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
            createdAt: true,
            senderWallet: {
              select: {
                paymentPointer: true,
                providerName: true,
              },
            },
          },
        },
        outgoingPayments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            openPaymentsResourceId: true,
            debitAmountMinor: true,
            sentAmountMinor: true,
            debitAssetCode: true,
            debitAssetScale: true,
            receiveAmountMinor: true,
            receiveAssetCode: true,
            receiveAssetScale: true,
            status: true,
            failed: true,
            failureReason: true,
            createdAt: true,
          },
        },
        authorizationSessions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            authServerUrl: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
        },
        verificationAttempts: { orderBy: { createdAt: 'desc' } },
        verificationLogs: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (
      user.role === 'VENDOR' &&
      !user.vendors.some((v) => v.id === order.vendorId)
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (user.role === 'STUDENT' && order.studentUserId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ order: serializeBigInt(order) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error loading order' },
      { status }
    );
  }
}

/**
 * Security Guardrail:
 * Arbitrary direct status modification (especially marking an order PAID)
 * is strictly forbidden. Orders may ONLY transition to PAID via the
 * independent Payment Verification Engine.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req);
    const { id } = await context.params;
    const meta = await getRequestMeta(req);
    const body = await req.json().catch(() => ({}));

    await recordAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'UNAUTHORIZED_STATUS_MODIFICATION_BLOCKED',
      entityType: 'Order',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { attemptedPayload: body },
    });

    return NextResponse.json(
      {
        error:
          'Direct order status modification is prohibited. Orders can only become PAID after independent verification of the vendor incoming payment.',
      },
      { status: 403 }
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 401;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Forbidden' },
      { status }
    );
  }
}
