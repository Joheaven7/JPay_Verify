'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, MapPin, ShieldCheck, Store, Wallet } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface VendorDetail {
  id: string;
  businessName: string;
  category: string;
  campusLocation: string;
  description: string | null;
  status: string;
  settlementLabel: string;
  wallets: Array<{
    isPrimary: boolean;
    walletAddress: {
      paymentPointer: string;
      providerName: string;
      assetCode: string;
      isSimulated: boolean;
    };
  }>;
  products: Array<{
    id: string;
    name: string;
    description: string | null;
    priceMinor: string;
    assetCode: string;
    assetScale: number;
  }>;
  orders: Array<{
    id: string;
    orderReference: string;
    title: string;
    description: string | null;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
    expiresAt: string;
    paymentRequests: Array<{ token: string; paymentUrl: string }>;
  }>;
}

export default function StudentVendorDetailPage() {
  const params = useParams<{ id: string }>();
  const [vendor, setVendor] = useState<VendorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/student/vendors/${params.id}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Vendor not found.');
          return;
        }
        setVendor(json.vendor);
      })
      .catch(() => setError('Network error loading vendor details.'))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <DashboardSkeleton />;

  if (error || !vendor) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" />}
        title="Vendor unavailable"
        description={error || 'This vendor could not be found.'}
        action={
          <Link href="/student/vendors" className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white">
            Back to vendors
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/student/vendors"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
      >
        <ArrowLeft className="h-4 w-4" />
        All vendors
      </Link>

      <PageHeader
        title={vendor.businessName}
        description={vendor.description || `${vendor.category} at ${vendor.campusLocation}`}
        badges={
          <>
            <StatusBadge status={vendor.status} />
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--verified-border)] bg-[var(--mint-wash)] px-3 py-1 text-xs font-semibold text-[var(--verified-text)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {vendor.settlementLabel}
            </span>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Payment information</CardTitle>
            <CardDescription>Verified receiving wallets and location</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <MapPin className="h-4 w-4 text-[var(--verified-text)]" />
              <span>{vendor.campusLocation}</span>
            </div>

            {vendor.wallets.length === 0 ? (
              <p className="text-[var(--clay-text)] font-semibold">
                This vendor has not connected a receiving wallet yet.
              </p>
            ) : (
              vendor.wallets.map((w) => (
                <div
                  key={w.walletAddress.paymentPointer}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Wallet className="h-3.5 w-3.5 text-[var(--verified-text)]" />
                      {w.walletAddress.providerName}
                    </span>
                    <span className="font-mono text-[11px] font-bold">
                      {w.walletAddress.assetCode}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                    {w.walletAddress.paymentPointer}
                  </p>
                </div>
              ))
            )}

            {vendor.products.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2">
                <p className="font-bold text-[var(--text-secondary)]">Menu / typical items</p>
                {vendor.products.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-1">
                    <span>{p.name}</span>
                    <span className="font-mono font-bold">
                      {formatMinorString(p.priceMinor, p.assetCode, p.assetScale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Active payment orders</CardTitle>
            <CardDescription>
              Select an open order created by this vendor to review the quote and pay
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {vendor.orders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No active payment requests"
                  description="Ask the cashier to create your order at the counter, then scan their QR code."
                />
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {vendor.orders.map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                    <div>
                      <p className="text-sm font-bold">{o.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="font-mono">{o.orderReference}</span>
                        <ExpiryCountdown expiresAt={o.expiresAt} />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-bold">
                        {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                      </span>
                      {o.paymentRequests[0] && (
                        <Link
                          href={`/pay/${o.paymentRequests[0].token}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
                        >
                          Pay order
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
