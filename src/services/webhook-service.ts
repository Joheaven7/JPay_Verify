import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { verifyOrderPayment } from './verification-engine';

/**
 * Verifies Rafiki's `X-Rafiki-Webhook-Signature` header (`t=<ts>, v1=<hmac>`).
 * Uses timing-safe comparison against raw request body bytes.
 */
export function verifyRafikiWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secret?: string;
  toleranceSeconds?: number;
}): { valid: boolean; reason?: string } {
  const secret = params.secret ?? process.env.RAFIKI_WEBHOOK_SECRET;
  if (!secret) {
    return { valid: false, reason: 'RAFIKI_WEBHOOK_SECRET not configured' };
  }
  if (!params.signatureHeader) {
    return { valid: false, reason: 'Missing X-Rafiki-Webhook-Signature header' };
  }

  const parts = Object.fromEntries(
    params.signatureHeader.split(',').map((segment) => {
      const idx = segment.indexOf('=');
      if (idx === -1) return [segment.trim(), ''];
      return [
        segment.slice(0, idx).trim(),
        segment.slice(idx + 1).trim(),
      ];
    })
  );

  const timestamp = parts['t'];
  const v1 = parts['v1'];

  if (!timestamp || !/^\d+$/.test(timestamp) || !v1 || !/^[a-f\d]{64}$/i.test(v1)) {
    return { valid: false, reason: 'Malformed signature header' };
  }

  const tsNum = Number(timestamp);
  if (!Number.isSafeInteger(tsNum)) {
    return { valid: false, reason: 'Invalid webhook timestamp' };
  }
  const tolerance =
    params.toleranceSeconds ??
    Number(process.env.RAFIKI_WEBHOOK_TOLERANCE_SECONDS || 300);

  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    return { valid: false, reason: 'Invalid webhook timestamp tolerance configuration' };
  }
  {
    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - tsNum) > tolerance) {
      return { valid: false, reason: 'Webhook timestamp outside tolerance window' };
    }
  }

  const signedPayload = `${timestamp}.${params.rawBody}`;
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');

  if (v1.length !== expectedHex.length) {
    return { valid: false, reason: 'Signature digest length mismatch' };
  }

  const match = crypto.timingSafeEqual(
    Buffer.from(expectedHex, 'hex'),
    Buffer.from(v1, 'hex')
  );

  return match ? { valid: true } : { valid: false, reason: 'Signature mismatch' };
}

export function buildRafikiWebhookSignature(
  rawBody: string,
  secret: string,
  timestamp = Math.floor(Date.now() / 1000)
): string {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return `t=${timestamp}, v1=${digest}`;
}

export async function processWebhookEvent(params: {
  externalEventId: string;
  eventType: string;
  resourceId?: string;
  signatureHeader: string | null;
  signatureValid: boolean;
  payload: Record<string, unknown>;
}) {
  let event = await prisma.webhookEvent.findUnique({
    where: { externalEventId: params.externalEventId },
  });

  if (event?.processed) {
    return {
      duplicate: true,
      webhookEventId: event.id,
      processed: true,
      verificationTriggered: false,
    };
  }

  if (event) {
    event = await prisma.webhookEvent.update({
      where: { id: event.id },
      data: {
        eventType: params.eventType,
        resourceId: params.resourceId ?? null,
        signatureHeader: params.signatureHeader,
        signatureValid: params.signatureValid,
        payload: params.payload as Prisma.InputJsonValue,
        attempts: { increment: 1 },
        processingError: null,
      },
    });
  } else {
    try {
      event = await prisma.webhookEvent.create({
        data: {
          externalEventId: params.externalEventId,
          eventType: params.eventType,
          resourceId: params.resourceId ?? null,
          signatureHeader: params.signatureHeader,
          signatureValid: params.signatureValid,
          payload: params.payload as Prisma.InputJsonValue,
          attempts: 1,
        },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      event = await prisma.webhookEvent.findUniqueOrThrow({
        where: { externalEventId: params.externalEventId },
      });
      if (event.processed) {
        return { duplicate: true, webhookEventId: event.id, processed: true, verificationTriggered: false };
      }
      event = await prisma.webhookEvent.update({
        where: { id: event.id },
        data: {
          signatureHeader: params.signatureHeader,
          signatureValid: params.signatureValid,
          payload: params.payload as Prisma.InputJsonValue,
          attempts: { increment: 1 },
          processingError: null,
        },
      });
    }
  }

  if (!params.signatureValid) {
    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: {
        processed: false,
        processingError: 'Invalid webhook signature',
      },
    });
    return {
      duplicate: false,
      webhookEventId: event.id,
      processed: false,
      verificationTriggered: false,
      error: 'Invalid webhook signature',
    };
  }

  // IMPORTANT SECURITY RULE:
  // Webhook notifications NEVER directly mark an order PAID.
  // Instead, they trigger the independent Payment Verification Engine.
  let verificationResult = null;
  if (
    params.resourceId &&
    (params.eventType === 'incoming_payment.completed' ||
      params.eventType === 'incoming_payment.created' ||
      params.eventType === 'outgoing_payment.completed')
  ) {
    const incoming = await prisma.incomingPayment.findFirst({
      where: {
        OR: [
          { openPaymentsResourceId: params.resourceId },
          {
            order: {
              outgoingPayments: {
                some: { openPaymentsResourceId: params.resourceId },
              },
            },
          },
        ],
      },
    });

    if (incoming) {
      try {
        verificationResult = await verifyOrderPayment({
          orderId: incoming.orderId,
          triggerSource: 'WEBHOOK',
        });
      } catch (err) {
        await prisma.webhookEvent.update({
          where: { id: event.id },
          data: {
            processingError: err instanceof Error ? err.message : 'Verification error',
          },
        });
        return {
          duplicate: false,
          webhookEventId: event.id,
          processed: false,
          verificationTriggered: true,
        };
      }
    }
  }

  await prisma.webhookEvent.update({
    where: { id: event.id },
    data: {
      processed: true,
      processedAt: new Date(),
    },
  });

  return {
    duplicate: false,
    webhookEventId: event.id,
    processed: true,
    verificationTriggered: verificationResult !== null,
    verificationResult,
  };
}
