'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CreditCard, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface PaymentOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  createdAt: string;
  vendor: { businessName: string };
}

export default function StudentPaymentsPage() {
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED'>('ALL');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Could not load payments.');
          return;
        }
        setOrders(json.orders || []);
      })
      .catch(() => setError('Network error loading payments.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'COMPLETED' && o.status !== 'PAID') return false;
      if (filter === 'EXPIRED' && o.status !== 'EXPIRED') return false;
      if (
        filter === 'PENDING' &&
        !['CREATED', 'AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'PAYMENT_PENDING'].includes(o.status)
      ) {
        return false;
      }
      if (filter === 'PROCESSING' && !['AUTHORIZED', 'PROCESSING'].includes(o.status)) {
        return false;
      }
      if (
        filter === 'FAILED' &&
        !['FAILED', 'DECLINED', 'PARTIAL', 'NOT_CONFIRMED'].includes(o.status)
      ) {
        return false;
      }
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(s) ||
          o.vendor.businessName.toLowerCase().includes(s) ||
          o.title.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [orders, filter, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My payments"
        description="Current and past campus payment requests initiated from your account"
        actions={
          <Link
            href="/student/vendors"
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
          >
            Discover vendors
          </Link>
        }
      />

      {error ? (
        <EmptyState title="Unable to load payments" description={error} />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle>Payment requests ({filtered.length})</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search reference or vendor…"
                    aria-label="Search payments"
                    className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs">
                  {(['ALL', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setFilter(tab);
                        setPage(1);
                      }}
                      className={`min-h-9 rounded-full px-3 font-semibold cursor-pointer ${
                        filter === tab
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {tab.charAt(0) + tab.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            {paged.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CreditCard className="h-5 w-5" />}
                  title="No matching payments"
                  description="Adjust your status filter or start a payment from a vendor QR."
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Vendor</th>
                    <th className="px-4 py-3 font-semibold">Amount</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paged.map((o) => (
                    <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                      <td className="px-4 py-3">{o.vendor.businessName}</td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                        {new Date(o.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/student/payments/${o.id}`}
                          className="font-bold text-[var(--verified-text)] hover:underline"
                        >
                          View details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="font-mono text-xs text-[var(--text-muted)]">
            {page} / {totalPages}
          </span>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
