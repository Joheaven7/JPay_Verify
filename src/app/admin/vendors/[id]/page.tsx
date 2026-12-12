'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Store, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface AdminVendorDetail {
  id: string;
  businessName: string;
  category: string;
  campusLocation: string;
  description: string | null;
  status: string;
  owner: { fullName: string; email: string };
  wallets: Array<{
    isPrimary: boolean;
    walletAddress: { paymentPointer: string; providerName: string; assetCode: string };
  }>;
  orders: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminVendorDetailPage() {
  const params = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const [vendor, setVendor] = useState<AdminVendorDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/vendors/${params.id}`);
    const json = await res.json();
    if (res.ok) setVendor(json.vendor);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(status: 'APPROVED' | 'SUSPENDED') {
    if (!vendor) return;
    const res = await fetch(`/api/admin/vendors/${vendor.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      pushToast({ tone: status === 'APPROVED' ? 'success' : 'warning', title: `Vendor ${status}.` });
      await load();
    }
  }

  if (loading) return <DashboardSkeleton />;

  if (!vendor) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" />}
        title="Vendor not found"
        description="Return to the vendor directory."
        action={
          <Link href="/admin/vendors" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            All vendors
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/vendors"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to vendors
      </Link>

      <PageHeader
        title={vendor.businessName}
        description={`${vendor.category} · ${vendor.campusLocation} · Owner: ${vendor.owner.fullName} (${vendor.owner.email})`}
        badges={<StatusBadge status={vendor.status} />}
        actions={
          vendor.status !== 'APPROVED' ? (
            <Button size="sm" onClick={() => updateStatus('APPROVED')}>
              <CheckCircle2 className="h-4 w-4" />
              Approve Vendor
            </Button>
          ) : (
            <Button size="sm" variant="danger" onClick={() => updateStatus('SUSPENDED')}>
              <XCircle className="h-4 w-4" />
              Suspend Vendor
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Connected receiving wallets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {vendor.wallets.length === 0 ? (
              <p className="text-[var(--text-muted)]">No wallet configured.</p>
            ) : (
              vendor.wallets.map((w) => (
                <div key={w.walletAddress.paymentPointer} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="font-bold">{w.walletAddress.providerName} ({w.walletAddress.assetCode})</p>
                  <p className="mt-1 font-mono text-[11px] break-all">{w.walletAddress.paymentPointer}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Recent vendor orders ({vendor.orders.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
            {vendor.orders.length === 0 ? (
              <div className="p-6 text-[var(--text-muted)]">No orders recorded yet.</div>
            ) : (
              vendor.orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div>
                    <p className="font-mono font-bold">{o.orderReference}</p>
                    <p className="text-[var(--text-muted)]">{o.title}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </span>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
