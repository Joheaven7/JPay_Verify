import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  getRequestMeta,
  hashPassword,
  requireAuth,
  verifyPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  phoneNumber: z.string().max(30).optional(),
  department: z.string().max(100).optional(),
  campus: z.string().max(120).optional(),
  businessName: z.string().min(2).max(120).optional(),
  category: z.string().max(80).optional(),
  campusLocation: z.string().max(120).optional(),
  description: z.string().max(400).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const { passwordHash: _, ...safeUser } = user;
    return NextResponse.json({ user: serializeBigInt(safeUser) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 401;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unauthorized' },
      { status }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req);
    const meta = await getRequestMeta(req);
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let newPasswordHash: string | undefined;

    if (data.newPassword) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: 'Current password is required to set a new password' },
          { status: 400 }
        );
      }
      const ok = await verifyPassword(data.currentPassword, user.passwordHash);
      if (!ok) {
        return NextResponse.json(
          { error: 'Current password is incorrect' },
          { status: 400 }
        );
      }
      newPasswordHash = await hashPassword(data.newPassword);
    }

    await prisma.$transaction(async (tx) => {
      if (data.fullName || newPasswordHash) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            ...(data.fullName ? { fullName: data.fullName.trim() } : {}),
            ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}),
          },
        });
      }

      if (user.role === 'STUDENT' && user.studentProfile) {
        await tx.studentProfile.update({
          where: { userId: user.id },
          data: {
            ...(data.phoneNumber !== undefined
              ? { phoneNumber: data.phoneNumber.trim() || null }
              : {}),
            ...(data.department ? { department: data.department.trim() } : {}),
            ...(data.campus ? { campus: data.campus.trim() } : {}),
          },
        });
      }

      if (user.role === 'VENDOR' && user.vendors[0]) {
        await tx.vendor.update({
          where: { id: user.vendors[0].id },
          data: {
            ...(data.businessName ? { businessName: data.businessName.trim() } : {}),
            ...(data.category ? { category: data.category.trim() } : {}),
            ...(data.campusLocation ? { campusLocation: data.campusLocation.trim() } : {}),
            ...(data.description !== undefined
              ? { description: data.description.trim() || null }
              : {}),
          },
        });
      }

      await recordAuditLog(
        {
          actorUserId: user.id,
          actorRole: user.role,
          action: newPasswordHash ? 'USER_PASSWORD_UPDATED' : 'USER_PROFILE_UPDATED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );
    });

    const refreshed = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        studentProfile: { include: { defaultWallet: true } },
        vendors: { include: { wallets: { include: { walletAddress: true } } } },
      },
    });
    const safeUser = refreshed
      ? (({ passwordHash: _, ...rest }) => rest)(refreshed)
      : null;
    return NextResponse.json({ user: serializeBigInt(safeUser) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Profile update failed' },
      { status }
    );
  }
}
