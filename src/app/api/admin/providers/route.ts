import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { PROVIDER_REGISTRY } from '@/services/open-payments/registry';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'admin:providers:manage');
    return NextResponse.json({ providers: PROVIDER_REGISTRY });
  } catch (error) {
    const status = (error as { status?: number })?.status || 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Provider lookup failed' }, { status });
  }
}
