import { PaymentStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertValidTransition } from '@/lib/status-machine';
import { verifyOrderPayment } from './verification-engine';
import { processWebhookEvent } from './webhook-service';

const RECONCILABLE_STATUSES: PaymentStatus[] = [
  'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'AUTHORIZATION_REQUIRED',
  'AUTHORIZED', 'PROCESSING', 'PARTIAL', 'NOT_CONFIRMED',
];

export async function runPaymentReconciliation(batchSize = 50) {
  const now = new Date();
  const limit = Math.min(Math.max(batchSize, 1), 200);
  const orders = await prisma.order.findMany({
    where: {
      status: { in: RECONCILABLE_STATUSES },
      OR: [
        { expiresAt: { lte: now } },
        { updatedAt: { lte: new Date(now.getTime() - 60_000) } },
      ],
    },
    orderBy: { updatedAt: 'asc' },
    take: limit,
    select: { id: true, status: true, expiresAt: true, vendorId: true },
  });

  let expired = 0;
  let checked = 0;
  let errors = 0;
  for (const order of orders) {
    if (order.expiresAt <= now) {
      try {
        await prisma.$transaction(async (tx) => {
          const current = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
          if (current.status === 'PAID' || current.status === 'REFUNDED' || current.status === 'EXPIRED') return;
          assertValidTransition(current.status, 'EXPIRED');
          const result = await tx.order.updateMany({
            where: { id: order.id, status: current.status },
            data: { status: 'EXPIRED' },
          });
          if (result.count !== 1) return;
          await tx.incomingPayment.updateMany({
            where: { orderId: order.id },
            data: { accessTokenEncrypted: null },
          });
          await tx.verificationLog.create({
            data: {
              orderId: order.id,
              vendorId: order.vendorId,
              step: 'RECONCILIATION_EXPIRY',
              status: 'INFO',
              message: 'Payment request expired during scheduled reconciliation',
            },
          });
          await tx.auditLog.create({
            data: {
              actorRole: 'SYSTEM_RECONCILIATION',
              action: 'ORDER_EXPIRED_BY_RECONCILIATION',
              entityType: 'Order',
              entityId: order.id,
              previousState: current.status,
              newState: 'EXPIRED',
            },
          });
          expired += 1;
        });
      } catch {
        errors += 1;
      }
      continue;
    }

    try {
      await verifyOrderPayment({ orderId: order.id, triggerSource: 'POLLING' });
      checked += 1;
    } catch {
      errors += 1;
    }
  }

  const events = await prisma.webhookEvent.findMany({
    where: {
      signatureValid: true,
      processed: false,
      attempts: { lt: 10 },
    },
    orderBy: { receivedAt: 'asc' },
    take: limit,
  });
  let retriedWebhooks = 0;
  for (const event of events) {
    try {
      const payload = event.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Stored webhook payload is not an object');
      }
      const body = payload as Record<string, unknown>;
      const data = body.data && typeof body.data === 'object'
        ? body.data as Record<string, unknown>
        : undefined;
      const resourceId = typeof data?.id === 'string'
        ? data.id
        : typeof body.resourceId === 'string' ? body.resourceId : undefined;
      const result = await processWebhookEvent({
        externalEventId: event.externalEventId,
        eventType: event.eventType,
        resourceId,
        signatureHeader: event.signatureHeader,
        signatureValid: true,
        payload: body,
      });
      if (result.processed) retriedWebhooks += 1;
      else errors += 1;
    } catch (error) {
      errors += 1;
      await prisma.webhookEvent.update({
        where: { id: event.id },
        data: {
          attempts: { increment: 1 },
          processingError: error instanceof Error ? error.message : 'Webhook retry failed',
        },
      });
    }
  }

  const expiredGrantCredentials = await prisma.authorizationSession.updateMany({
    where: {
      expiresAt: { lte: now },
      OR: [
        { continueToken: { not: null } },
        { accessToken: { not: null } },
      ],
    },
    data: { continueToken: null, accessToken: null },
  });

  return {
    scannedOrders: orders.length,
    checkedPayments: checked,
    expiredOrders: expired,
    retriedWebhooks,
    expiredGrantCredentialsCleared: expiredGrantCredentials.count,
    errors,
  };
}
