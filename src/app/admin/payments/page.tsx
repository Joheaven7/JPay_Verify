'use client';

import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Eye, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { OrderEvidenceModal } from '@/components/admin/order-evidence-modal';
import { formatMinorString } from '@/lib/utils';

interface AdminPaymentOrder {
  id: string;
  orderReference: string;
  status: string;
  paymentMode: string;
  createdAt: string;
  vendor: { businessName: string };
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    incomingAmountMinor: string;
    receivedAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
    walletAddress: { providerName: string };
  }>;
}

export default function AdminPaymentsPage() {
  const [orders, setOrders] = useState<AdminPaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [inspectId, setInspectId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return orders;
    const s = q.toLowerCase();
    return orders.filter(
      (o) =>
        o.orderReference.toLowerCase().includes(s) ||
        o.vendor.businessName.toLowerCase().includes(s) ||
        (o.incomingPayments[0]?.openPaymentsResourceId || '').toLowerCase().includes(s)
    );
  }, [orders, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment operations"
        description="Incoming payment resources and settlement progress (sensitive provider tokens redacted)"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Incoming payment records ({filtered.length})</CardTitle>
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search ref, vendor, or resource…"
                aria-label="Search payment operations"
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<CreditCard className="h-5 w-5" />} title="No payment records" description="Adjust your search query." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order Ref</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Expected</th>
                  <th className="px-4 py-3 font-semibold">Received</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((o) => {
                  const inc = o.incomingPayments?.[0];
                  return (
                    <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                      <td className="px-4 py-3">{o.vendor.businessName}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {inc?.walletAddress?.providerName || o.paymentMode}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {inc ? formatMinorString(inc.incomingAmountMinor, inc.assetCode, inc.assetScale) : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {inc ? formatMinorString(inc.receivedAmountMinor, inc.assetCode, inc.assetScale) : '—'}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Button size="xs" variant="outline" onClick={() => setInspectId(o.id)}>
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <OrderEvidenceModal orderId={inspectId} onClose={() => setInspectId(null)} />
    </div>
  );
}
