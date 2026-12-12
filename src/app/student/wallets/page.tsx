'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Lock, Plus, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useToast } from '@/components/ui/toast';

interface WalletInfo {
  id: string;
  paymentPointer: string;
  providerName: string;
  assetCode: string;
  isSimulated: boolean;
}

const PROVIDER_CATALOG = [
  {
    name: 'Cloud Nine / Happy Life Bank (Open Payments Testnet)',
    status: 'Operational (Simulation or Local Rafiki)',
    supported: true,
    note: 'Supports wallet discovery, quotes, GNAP interactive consent, and incoming/outgoing verification.',
  },
  {
    name: 'Telebirr',
    status: 'Requires partnership & API access',
    supported: false,
    note: 'Not integrated. No fake Telebirr endpoints or simulated balances are provided.',
  },
  {
    name: 'Commercial Bank of Ethiopia / CBE Birr',
    status: 'Not yet supported',
    supported: false,
    note: 'Requires licensed bank API / intermediary integration.',
  },
];

export default function StudentWalletsPage() {
  const { pushToast } = useToast();
  const [defaultWallet, setDefaultWallet] = useState<WalletInfo | null>(null);
  const [available, setAvailable] = useState<WalletInfo[]>([]);
  const [pointer, setPointer] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch('/api/student/wallets');
    const json = await res.json();
    if (res.ok) {
      setDefaultWallet(json.defaultWallet ?? null);
      setAvailable(json.availableWallets || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function connectWallet(targetPointer: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/student/wallets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentPointer: targetPointer }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Wallet discovery failed.',
          actionHint: 'Check the $ pointer or HTTPS wallet URL and try again.',
        });
      } else {
        pushToast({
          tone: 'success',
          title: `Connected ${json.wallet.paymentPointer}`,
          actionHint: 'This wallet is now your default source wallet at checkout.',
        });
        setPointer('');
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallets and providers"
        description="Discover and connect compatible Open Payments wallets. JPay Verify never asks for a PIN, OTP, or password."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Connected source wallet</CardTitle>
            <CardDescription>
              Balances are never fabricated; authorization happens directly on your provider&apos;s GNAP consent screen.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {defaultWallet ? (
              <div className="rounded-2xl border border-[var(--verified-border)] bg-[var(--mint-wash)] p-4 text-xs text-[var(--verified-text)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    Default wallet connected
                  </span>
                  <span className="font-mono font-bold">{defaultWallet.assetCode}</span>
                </div>
                <p className="mt-2 font-mono font-semibold text-[var(--text-primary)] break-all">
                  {defaultWallet.paymentPointer}
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">{defaultWallet.providerName}</p>
              </div>
            ) : (
              <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)]">
                No default wallet selected yet. Discover or choose a compatible wallet below.
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                connectWallet(pointer);
              }}
              className="space-y-2.5"
            >
              <label htmlFor="discover-pointer" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Discover &amp; connect Open Payments pointer
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="discover-pointer"
                  required
                  value={pointer}
                  onChange={(e) => setPointer(e.target.value)}
                  placeholder="$cloud-nine-wallet-backend/accounts/gfranklin"
                  className="min-h-11 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-xs"
                />
                <Button type="submit" disabled={saving}>
                  <Plus className="h-4 w-4" />
                  {saving ? 'Connecting…' : 'Connect'}
                </Button>
              </div>
            </form>

            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              <Lock className="h-4 w-4 shrink-0 text-[var(--verified-text)]" />
              <span>Zero PINs, OTPs, or private keys are collected or stored.</span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Discovered compatible wallets</CardTitle>
            <CardDescription>Select a discovered wallet address as your default source</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
            {available.map((w) => {
              const isSelected = defaultWallet?.id === w.id;
              return (
                <div key={w.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-[var(--verified-text)]" />
                      {w.providerName} ({w.assetCode})
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
                      {w.paymentPointer}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant={isSelected ? 'subtle' : 'outline'}
                    disabled={isSelected || saving}
                    onClick={() => connectWallet(w.paymentPointer)}
                  >
                    {isSelected ? 'Selected' : 'Use wallet'}
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Honest Provider Classification */}
      <Card>
        <CardHeader>
          <CardTitle>Financial service provider status</CardTitle>
          <CardDescription>Honest classification of operational vs unintegrated providers</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3 text-xs">
          {PROVIDER_CATALOG.map((p) => (
            <div
              key={p.name}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-[var(--text-primary)]">{p.name}</p>
                <Info className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </div>
              <p
                className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${
                  p.supported
                    ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                    : 'bg-[var(--clay-soft)] text-[var(--clay-text)]'
                }`}
              >
                {p.status}
              </p>
              <p className="text-[var(--text-secondary)] leading-relaxed">{p.note}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
