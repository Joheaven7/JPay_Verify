import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'node:crypto';
import { assertSameOrigin } from '@/lib/auth';
import { checkoutActor } from '@/lib/guest-checkout';
import { executeIdempotent, IdempotencyConflictError } from '@/lib/idempotency';
import { checkRateLimit } from '@/lib/rate-limit';
import { finalizeGnapAndSubmitOutgoing } from '@/services/order-service';
import { SimulationScenario } from '@/services/open-payments/types';

const submitSchema = z.object({
  authSessionId: z.string().min(1),
  paymentRequestToken: z.string().min(20).max(128),
  interactRef: z.string().default('sim_interact_ok'),
  decision: z.enum(['APPROVE', 'DECLINE']).default('APPROVE'),
  scenario: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid submission payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const actor = await checkoutActor(req, parsed.data.paymentRequestToken, id);
    if (!actor) return NextResponse.json({ error: 'Valid payment link required' }, { status: 403 });
    const capabilityId = crypto.createHash('sha256').update(parsed.data.paymentRequestToken).digest('hex').slice(0, 24);
    const rate = checkRateLimit(`submit-pay:${capabilityId}`, 12, 60_000);
    if (!rate.allowed) return NextResponse.json({ error: 'Too many payment submission requests' }, { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } });

    // A caller cannot vary the provider payment's idempotency scope by changing
    // a request header. One authorization session maps to one outgoing attempt.
    const idempotencyKey = `submit_${id}_${parsed.data.authSessionId}`;

    const result = await executeIdempotent(
      idempotencyKey,
      `submit-payment:${capabilityId}`,
      parsed.data,
      async () => {
        const res = await finalizeGnapAndSubmitOutgoing({
          orderId: id,
          authSessionId: parsed.data.authSessionId,
          interactRef: parsed.data.interactRef,
          decision: parsed.data.decision,
          idempotencyKey,
          scenario: parsed.data.scenario as SimulationScenario | undefined,
          actorUserId: actor.studentUserId,
          actorRole: actor.user?.role ?? 'GUEST',
        });
        return { statusCode: 200, body: res };
      }
    );

    return NextResponse.json(result.body, {
      status: result.statusCode,
      headers: result.replayed ? { 'X-Idempotent-Replay': 'true' } : undefined,
    });
  } catch (err) {
    if (err instanceof IdempotencyConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Payment submission failed' },
      { status }
    );
  }
}
