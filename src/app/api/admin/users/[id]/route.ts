import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { prisma } from '@/lib/prisma';

const patchUserSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const admin = await requireAuth(req, ['ADMIN']);
    const { id } = await context.params;
    const meta = await getRequestMeta(req);

    if (admin.id === id) {
      return NextResponse.json(
        { error: 'Administrators cannot deactivate their own active account' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid user update payload' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: parsed.data.isActive },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });

    await recordAuditLog({
      actorUserId: admin.id,
      actorRole: admin.role,
      action: parsed.data.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: id,
      previousState: String(target.isActive),
      newState: String(updated.isActive),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update user' },
      { status }
    );
  }
}
