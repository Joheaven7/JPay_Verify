'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, Search, Store } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';

interface VendorListItem {
  id: string;
  businessName: string;
  category: string;
  campusLocation: string;
  description: string | null;
  status: string;
  settlementLabel: string;
  openOrderCount: number;
  wallets: Array<{
    walletAddress: {
      paymentPointer: string;
      providerName: string;
      assetCode: string;
    };
  }>;
}

export default function StudentVendorsPage() {
  const [vendors, setVendors] = useState<VendorListItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (category) qs.set('category', category);

    fetch(`/api/student/vendors?${qs.toString()}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load campus vendors.');
          return;
        }
        setVendors(json.vendors || []);
        if (!category && json.categories?.length) {
          setCategories(json.categories);
        }
      })
      .catch(() => setError('Network error loading campus vendors.'))
      .finally(() => setLoading(false));
  }, [q, category]);

  if (loading && vendors.length === 0) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover vendors"
        description="Approved Jimma University merchants accepting Open Payments QR orders"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by vendor name, location, or category…"
            aria-label="Search vendors"
            className="min-h-11 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm focus:border-[var(--verified)] focus:outline-none"
          />
        </div>
        <select
          value={category}
          aria-label="Filter by category"
          onChange={(e) => setCategory(e.target.value)}
          className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold"
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <EmptyState title="Failed to load vendors" description={error} />
      ) : vendors.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No matching campus vendors"
          description="Try clearing your search or category filter."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <Card key={v.id} className="flex flex-col justify-between">
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-wash)] text-[var(--verified-text)]">
                    <Store className="h-5 w-5" />
                  </div>
                  <StatusBadge status={v.status} />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold">{v.businessName}</h2>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <MapPin className="h-3.5 w-3.5" />
                    {v.category} · {v.campusLocation}
                  </p>
                  {v.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {v.description}
                    </p>
                  )}
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <p className="text-[var(--text-muted)]">
                    Receiving provider:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {v.wallets[0]?.walletAddress.providerName || 'Not linked'}
                    </strong>
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">
                    Open payment requests: <strong>{v.openOrderCount}</strong>
                  </p>
                </div>

                <Link
                  href={`/student/vendors/${v.id}`}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--verified)] text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
                >
                  Open vendor details
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
