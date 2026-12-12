import { NextRequest, NextResponse } from 'next/server';
import { assertSameOrigin, getAuthenticatedUser, getRequestMeta } from '@/lib/auth';
import { validatePaymentCapability } from '@/lib/guest-checkout';
import { prisma } from '@/lib/prisma';
import { SimulationScenario } from '@/services/open-payments/types';
import { verifyOrderPayment } from '@/services/verification-engine';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const { id } = await context.params;
    const meta = await getRequestMeta(req);

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const user = await getAuthenticatedUser(req);
    const guestCapability = await validatePaymentCapability(body?.paymentRequestToken, id);
    if (!user && !guestCapability) return NextResponse.json({ error: 'Authentication or valid payment link required' }, { status: 401 });

    if (
      user?.role === 'VENDOR' &&
      !user.vendors.some((v) => v.id === order.vendorId)
    ) {
      return NextResponse.json(
        { error: 'Forbidden: vendor mismatch' },
        { status: 403 }
      );
    }
    if (user?.role === 'STUDENT' && order.studentUserId && order.studentUserId !== user.id && !guestCapability) {
      return NextResponse.json({ error: 'Forbidden: order is not associated with this student' }, { status: 403 });
    }

    const scenario = body?.scenario as SimulationScenario | undefined;

    const result = await verifyOrderPayment({
      orderId: id,
      triggerSource: 'MANUAL',
      actorUserId: user?.id,
      actorRole: user?.role ?? 'GUEST',
      scenario,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ verification: result });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification failed' },
      { status }
    );
  }
}
