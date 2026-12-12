import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin } from '@/lib/auth';
import { checkoutActor } from '@/lib/guest-checkout';
import { createOrderQuote } from '@/services/order-service';
import { SimulationScenario } from '@/services/open-payments/types';

const quoteSchema = z.object({
  senderWalletId: z.string().optional(),
  senderPaymentPointer: z.string().optional(),
  paymentRequestToken: z.string().min(20).max(128),
  scenario: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid quote request' }, { status: 400 });
    }
    const actor = await checkoutActor(req, parsed.data.paymentRequestToken, id);
    if (!actor) return NextResponse.json({ error: 'Valid payment link required' }, { status: 403 });
    if (!parsed.data.senderPaymentPointer && !parsed.data.senderWalletId && !actor.studentUserId) {
      return NextResponse.json({ error: 'Enter a wallet payment pointer to continue' }, { status: 400 });
    }
    if (!actor.studentUserId && parsed.data.senderWalletId) {
      return NextResponse.json({ error: 'Guest checkout requires a wallet payment pointer' }, { status: 400 });
    }

    const quote = await createOrderQuote({
      orderId: id,
      studentUserId: actor.studentUserId,
      senderWalletId: parsed.data.senderWalletId,
      senderPaymentPointer: parsed.data.senderPaymentPointer,
      scenario: parsed.data.scenario as SimulationScenario | undefined,
    });

    return NextResponse.json({ quote }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Quote creation failed' },
      { status }
    );
  }
}
