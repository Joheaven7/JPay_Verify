import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

export async function GET() {
  let dbHealthy = false;
  let dbMessage = 'Unknown';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbHealthy = true;
    dbMessage = 'PostgreSQL connected';
  } catch {
    // Health is public for deployment probes; never reflect driver errors or
    // connection details that could contain credentials.
    dbMessage = 'Database connection failed';
  }

  const activeMode = await getActivePaymentMode();
  const activeAdapter = getPaymentAdapter(activeMode);
  const simAdapter = getPaymentAdapter('SIMULATION');
  const realAdapter = getPaymentAdapter('REAL_TEST_INTEGRATION');

  const [activeHealth, simHealth, realHealth] = await Promise.all([
    activeAdapter.checkHealth(),
    simAdapter.checkHealth(),
    realAdapter.checkHealth(),
  ]);

  return NextResponse.json({
    status: dbHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    activePaymentMode: activeMode,
    database: {
      healthy: dbHealthy,
      message: dbMessage,
    },
    adapters: {
      active: { reachable: activeHealth.reachable, mode: activeHealth.mode },
      simulation: { reachable: simHealth.reachable, mode: simHealth.mode },
      realTestIntegration: { reachable: realHealth.reachable, mode: realHealth.mode },
    },
  });
}
