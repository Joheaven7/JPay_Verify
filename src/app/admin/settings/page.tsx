'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Save, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';

interface SettingsData {
  systemConfig: {
    activePaymentMode: 'SIMULATION' | 'REAL_TEST_INTEGRATION';
    etbToUsdRateMilli: number;
    defaultExpiryMins: number;
  } | null;
  health: {
    activeMode: string;
    simulation: { reachable: boolean; details: string };
    realTestIntegration: { reachable: boolean; details: string };
  };
}

export default function AdminSettingsPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rateMilli, setRateMilli] = useState('8');
  const [expiryMins, setExpiryMins] = useState('15');
  const [pendingMode, setPendingMode] = useState<'SIMULATION' | 'REAL_TEST_INTEGRATION' | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/dashboard');
    const json = await res.json();
    if (res.ok) {
      setData(json);
      if (json.systemConfig) {
        setRateMilli(String(json.systemConfig.etbToUsdRateMilli));
        setExpiryMins(String(json.systemConfig.defaultExpiryMins));
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveNumericConfig(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        etbToUsdRateMilli: Number(rateMilli),
        defaultExpiryMins: Number(expiryMins),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({ tone: 'error', title: json.error || 'Could not save settings.' });
    } else {
      pushToast({ tone: 'success', title: 'Platform thresholds updated and audited.' });
      await load();
    }
  }

  async function confirmSwitchMode(mode: 'SIMULATION' | 'REAL_TEST_INTEGRATION') {
    setPendingMode(null);
    const res = await fetch('/api/admin/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activePaymentMode: mode }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({ tone: 'error', title: json.error || 'Could not switch mode.' });
    } else {
      pushToast({ tone: 'success', title: `Active payment mode set to ${mode}.` });
      await load();
    }
  }

  if (loading || !data) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform settings"
        description="Configure active payment adapter mode, test-network conversion rate, and default order expiry"
        badges={<StatusBadge status={data.health.activeMode} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[var(--verified-text)]" />
              Payment mode &amp; thresholds
            </CardTitle>
            <CardDescription>All changes are validated server-side and recorded in Audit Logs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-[var(--text-secondary)]">Active adapter mode</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={data.health.activeMode === 'SIMULATION' ? 'primary' : 'outline'}
                  onClick={() => setPendingMode('SIMULATION')}
                >
                  SIMULATION
                </Button>
                <Button
                  size="sm"
                  variant={data.health.activeMode === 'REAL_TEST_INTEGRATION' ? 'primary' : 'outline'}
                  onClick={() => setPendingMode('REAL_TEST_INTEGRATION')}
                >
                  REAL_TEST_INTEGRATION
                </Button>
              </div>
            </div>

            <form onSubmit={saveNumericConfig} className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cfg-rate" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">
                    ETB → test USD rate (milli)
                  </label>
                  <input
                    id="cfg-rate"
                    type="number"
                    min={1}
                    max={1000}
                    value={rateMilli}
                    onChange={(e) => setRateMilli(e.target.value)}
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-exp" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">
                    Default order expiry (min)
                  </label>
                  <input
                    id="cfg-exp"
                    type="number"
                    min={1}
                    max={1440}
                    value={expiryMins}
                    onChange={(e) => setExpiryMins(e.target.value)}
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-sm"
                  />
                </div>
              </div>
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save configuration
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--verified-text)]" />
              System &amp; provider health
            </CardTitle>
            <CardDescription>Secret credentials and private keys are never displayed</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div>
                <p className="font-bold">Simulation adapter</p>
                <p className="mt-0.5 text-[var(--text-muted)]">{data.health.simulation.details}</p>
              </div>
              <span className="font-bold text-[var(--verified-text)]">
                {data.health.simulation.reachable ? 'Operational' : 'Down'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div>
                <p className="font-bold">Rafiki test-network adapter</p>
                <p className="mt-0.5 text-[var(--text-muted)]">{data.health.realTestIntegration.details}</p>
              </div>
              <span
                className={`font-bold ${
                  data.health.realTestIntegration.reachable
                    ? 'text-[var(--verified-text)]'
                    : 'text-[var(--amber-text)]'
                }`}
              >
                {data.health.realTestIntegration.reachable ? 'Connected' : 'Offline'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(pendingMode)}
        onClose={() => setPendingMode(null)}
        title="Confirm payment mode switch"
        subtitle="Changing the active adapter affects all newly created payment orders."
      >
        {pendingMode && (
          <div className="space-y-4 text-xs">
            <p>
              Switch active payment mode to <strong className="font-mono">{pendingMode}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPendingMode(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => confirmSwitchMode(pendingMode)}>
                Confirm switch
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
