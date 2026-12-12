import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { serializeBigInt } from '@/lib/money';
import { checkRateLimit } from '@/lib/rate-limit';
import { getRequestMeta } from '@/lib/auth';
import {
  processWebhookEvent,
  verifyRafikiWebhookSignature,
} from '@/services/webhook-service';

const webhookSchema = z.object({
  id: z.string().min(1).max(256).optional(),
  type: z.string().min(1).max(200).optional(),
  resourceId: z.string().min(1).max(2048).optional(),
  data: z.object({ id: z.string().min(1).max(2048).optional() }).passthrough().optional(),
}).passthrough();

export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > 1_048_576) {
      return NextResponse.json({ error: 'Webhook body is too large' }, { status: 413 });
    }
    const meta = await getRequestMeta(req);
    const rate = checkRateLimit(`rafiki-webhook:${meta.ipAddress}`, 120, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Webhook rate limit exceeded' }, {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      });
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > 1_048_576) {
      return NextResponse.json({ error: 'Webhook body is too large' }, { status: 413 });
    }
    const signatureHeader = req.headers.get('x-rafiki-webhook-signature');
    const eventTypeHeader = req.headers.get('x-rafiki-webhook-type');

    const sigCheck = verifyRafikiWebhookSignature({
      rawBody,
      signatureHeader,
    });

    let untrustedPayload: unknown;
    try {
      untrustedPayload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON webhook body' },
        { status: 400 }
      );
    }

    const validated = webhookSchema.safeParse(untrustedPayload);
    if (!validated.success) {
      return NextResponse.json({ error: 'Invalid Rafiki webhook event structure' }, { status: 400 });
    }
    const parsedPayload: Record<string, unknown> = validated.data;

    const externalEventId =
      typeof parsedPayload.id === 'string'
        ? parsedPayload.id
        : crypto.createHash('sha256').update(rawBody).digest('hex');

    if (eventTypeHeader && eventTypeHeader.length > 200) {
      return NextResponse.json({ error: 'Invalid webhook event type header' }, { status: 400 });
    }
    const eventType =
      eventTypeHeader ||
      (typeof parsedPayload.type === 'string'
        ? parsedPayload.type
        : 'unknown');

    const dataObj = parsedPayload.data as Record<string, unknown> | undefined;
    const resourceId =
      typeof dataObj?.id === 'string'
        ? dataObj.id
        : typeof parsedPayload.resourceId === 'string'
        ? parsedPayload.resourceId
        : undefined;

    const result = await processWebhookEvent({
      externalEventId,
      eventType,
      resourceId,
      signatureHeader,
      signatureValid: sigCheck.valid,
      payload: parsedPayload,
    });

    if (!sigCheck.valid) {
      return NextResponse.json(
        {
          error: sigCheck.reason || 'Invalid webhook signature',
          webhookEventId: result.webhookEventId,
        },
        { status: 401 }
      );
    }

    return NextResponse.json(serializeBigInt({ received: true, ...result }), {
      status: 200,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
