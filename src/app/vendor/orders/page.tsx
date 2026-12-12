'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ListOrdered, PlusCircle, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface OrderItem {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  createdAt: string;
  studentUser?: { fullName: string } | null;
}

export default function VendorOrdersPage() {
  const { pushToast } = useToast();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [q, setQ] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/vendor/dashboard');
    const json = await res.json();
    if (res.ok) setOrders(json.orders || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (dateFrom && new Date(o.createdAt) < new Date(dateFrom)) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(s) ||
          o.title.toLowerCase().includes(s) ||
          (o.studentUser?.fullName || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [orders, statusFilter, dateFrom, q]);

  async function verifyOrder(orderId: string) {
    setVerifyingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: json.error || 'Verification check failed.' });
      } else {
        pushToast({
          tone: json.verification.verified ? 'success' : 'warning',
          title: `${json.verification.newStatus}: ${json.verification.message}`,
        });
      }
      await load();
    } finally {
      setVerifyingId(null);
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Manage merchant orders and check real-time incoming payment verification"
        actions={
          <Link
            href="/vendor/orders/create"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
          >
            <PlusCircle className="h-4 w-4" />
            Create Order
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle>Vendor orders ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search reference or item…"
                  aria-label="Search vendor orders"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filter from date"
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <select
                value={statusFilter}
                aria-label="Filter by status"
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All statuses</option>
                <option value="PAID">Paid</option>
                <option value="AWAITING_PAYMENT">Awaiting payment</option>
                <option value="PAYMENT_PENDING">Payment pending</option>
                <option value="NOT_CONFIRMED">Not confirmed</option>
                <option value="PARTIAL">Partial</option>
                <option value="FAILED">Failed</option>
                <option value="DECLINED">Declined</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ListOrdered className="h-5 w-5" />}
                title="No orders found"
                description="Create a new order or clear your search filters."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order ID</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                    <td className="px-4 py-3">{o.studentUser?.fullName || 'Walk-in student'}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{o.title}</td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(o.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={verifyingId === o.id}
                          onClick={() => verifyOrder(o.id)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verify
                        </Button>
                        <Link
                          href={`/vendor/orders/${o.id}`}
                          className="font-bold text-[var(--verified-text)] hover:underline"
                        >
                          Details
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
