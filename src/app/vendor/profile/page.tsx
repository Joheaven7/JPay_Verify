'use client';

import { useEffect, useState } from 'react';
import { Save, Store, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';

export default function VendorProfilePage() {
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [vendorStatus, setVendorStatus] = useState('PENDING');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('');
  const [campusLocation, setCampusLocation] = useState('');
  const [description, setDescription] = useState('');
  const [primaryPointer, setPrimaryPointer] = useState('');
  const [providerName, setProviderName] = useState('');
  const [newPointer, setNewPointer] = useState('');

  async function load() {
    const res = await fetch('/api/vendor/dashboard');
    const json = await res.json();
    if (res.ok && json.vendor) {
      setVendorStatus(json.vendor.status);
      setBusinessName(json.vendor.businessName);
      setCategory(json.vendor.category);
      setCampusLocation(json.vendor.campusLocation);
      setDescription(json.vendor.description || '');
      const w = json.vendor.wallets?.find((x: { isPrimary: boolean }) => x.isPrimary) || json.vendor.wallets?.[0];
      if (w) {
        setPrimaryPointer(w.walletAddress.paymentPointer);
        setProviderName(w.walletAddress.providerName);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessName, category, campusLocation, description }),
      });
      const json = await res.json();
      if (!res.ok) pushToast({ tone: 'error', title: json.error || 'Could not update profile.' });
      else pushToast({ tone: 'success', title: 'Business profile saved.' });
    } finally {
      setSaving(false);
    }
  }

  async function connectWallet(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/vendor/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentPointer: newPointer }),
      });
      const json = await res.json();
      if (!res.ok) pushToast({ tone: 'error', title: json.error || 'Wallet discovery failed.' });
      else {
        pushToast({ tone: 'success', title: `Connected ${json.vendorWallet.walletAddress.paymentPointer}` });
        setNewPointer('');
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
        title="Vendor profile"
        description="Manage merchant details and Open Payments receiving wallet"
        badges={<StatusBadge status={vendorStatus} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-4 w-4 text-[var(--verified-text)]" />
              Business information
            </CardTitle>
            <CardDescription>Verification status is controlled exclusively by Campus Admins</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBusiness} className="space-y-4 text-xs">
              <div>
                <label htmlFor="vp-name" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Business name</label>
                <input id="vp-name" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vp-cat" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Category</label>
                  <input id="vp-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
                </div>
                <div>
                  <label htmlFor="vp-loc" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Campus location</label>
                  <input id="vp-loc" value={campusLocation} onChange={(e) => setCampusLocation(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
                </div>
              </div>
              <div>
                <label htmlFor="vp-desc" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Description</label>
                <textarea id="vp-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-sm" />
              </div>
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                Save business profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--verified-text)]" />
              Receiving wallet
            </CardTitle>
            <CardDescription>Only public payment pointer and provider metadata are displayed</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <p className="text-[var(--text-muted)]">Current receiving pointer</p>
              <p className="mt-1 font-mono font-bold break-all text-[var(--text-primary)]">
                {primaryPointer || 'Not connected yet'}
              </p>
              {providerName && <p className="mt-1 text-[var(--text-secondary)]">{providerName}</p>}
            </div>

            <form onSubmit={connectWallet} className="space-y-3">
              <label htmlFor="vp-wallet" className="block font-semibold text-[var(--text-secondary)]">
                Connect or replace receiving wallet pointer
              </label>
              <input
                id="vp-wallet"
                required
                value={newPointer}
                onChange={(e) => setNewPointer(e.target.value)}
                placeholder="$happy-life-bank-backend/accounts/ju-cafeteria"
                className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-xs"
              />
              <Button type="submit" variant="secondary" disabled={saving}>
                Discover &amp; Connect Wallet
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
