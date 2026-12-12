import { NextRequest, NextResponse } from 'next/server';
import { getRequestOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get('orderId');
  const nonce = searchParams.get('nonce');
  const interactRef = searchParams.get('interact_ref');
  const result = searchParams.get('result') || 'APPROVE';
  const origin = getRequestOrigin(req);

  if (!orderId || !nonce || !interactRef || interactRef.length > 512 || /[\x00-\x1f\x7f]/.test(interactRef) || !['APPROVE', 'DECLINE'].includes(result)) {
    return NextResponse.redirect(new URL('/student', origin));
  }

  const session = await prisma.authorizationSession.findUnique({
    where: { nonce },
    include: {
      order: {
        include: {
          paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      },
    },
  });

  const token = session?.order.paymentRequests[0]?.token;
  if (
    !token || !session || session.orderId !== orderId ||
    !session.expiresAt || session.expiresAt.getTime() <= Date.now() ||
    !['PENDING_INTERACTION', 'CALLBACK_RECEIVED'].includes(session.status)
  ) {
    return NextResponse.redirect(new URL('/student', origin));
  }

  if (session.status === 'CALLBACK_RECEIVED' && session.interactRef !== interactRef) {
    return NextResponse.redirect(new URL('/student', origin));
  }
  if (session.status === 'PENDING_INTERACTION') {
    const claimed = await prisma.authorizationSession.updateMany({
      where: { id: session.id, status: 'PENDING_INTERACTION', nonce, orderId },
      data: { status: 'CALLBACK_RECEIVED', interactRef },
    });
    if (claimed.count !== 1) return NextResponse.redirect(new URL('/student', origin));
  }

  const target = new URL(`/pay/${token}`, origin);
  target.searchParams.set('authSessionId', session.id);
  target.searchParams.set('interact_ref', interactRef);
  target.searchParams.set('decision', result === 'DECLINE' ? 'DECLINE' : 'APPROVE');
  return NextResponse.redirect(target);
}
