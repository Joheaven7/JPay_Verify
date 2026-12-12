import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import { getPaidReceiptByCapability, getReceiptDetail } from '@/lib/guest-checkout';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest, context: { params: Promise<{ reference: string }> }) {
  const { reference } = await context.params;
  const guestOrder = await getPaidReceiptByCapability(reference);
  if (guestOrder) return NextResponse.json({ order: serializeBigInt(guestOrder) });
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: 'Paid receipt not found' }, { status: 404 });
  const candidate = await prisma.order.findUnique({ where: { id: reference }, select: { vendorId: true, studentUserId: true, status: true } });
  if (!candidate || candidate.status !== 'PAID' || (user.role === 'STUDENT' && candidate.studentUserId !== user.id) || (user.role === 'VENDOR' && !user.vendors.some((v) => v.id === candidate.vendorId))) {
    return NextResponse.json({ error: 'Paid receipt not found' }, { status: 404 });
  }
  const order = await getReceiptDetail(reference);
  return NextResponse.json({ order: serializeBigInt(order) });
}
