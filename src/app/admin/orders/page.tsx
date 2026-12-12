'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, ListOrdered, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { OrderEvidenceModal } from '@/components/admin/order-evidence-modal';
import { formatMinorString } from '@/lib/utils';

interface AdminOrderRow {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  paymentMode: string;
  createdAt: string;
  vendor: { businessName: string };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [inspectId, setInspectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/dashboard');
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
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(s) ||
          o.title.toLowerCase().includes(s) ||
          o.vendor.businessName.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [orders, statusFilter, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform orders"
        description="Monitor orders across all vendors. Admins cannot manually mark unverified orders Paid."
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Orders ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search reference or vendor…"
                  aria-label="Search platform orders"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                aria-label="Filter order status"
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
              <EmptyState icon={<ListOrdered className="h-5 w-5" />} title="No orders match" description="Try clearing your search or status filter." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                    <td className="px-4 py-3">{o.vendor.businessName}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{o.title}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="xs" variant="outline" onClick={() => setInspectId(o.id)}>
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <OrderEvidenceModal orderId={inspectId} onClose={() => setInspectId(null)} />
    </div>
  );
}
