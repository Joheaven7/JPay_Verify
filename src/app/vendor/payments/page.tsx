'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CreditCard, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface VendorPaymentRow {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  paymentMode: string;
  createdAt: string;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    receivedAmountMinor: string;
    incomingAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
  }>;
}

export default function VendorPaymentsPage() {
  const { pushToast } = useToast();
  const [orders, setOrders] = useState<VendorPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/vendor/dashboard');
    const json = await res.json();
    if (res.ok) setOrders(json.orders || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function reverify(orderId: string) {
    setCheckingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      pushToast({
        tone: json.verification?.verified ? 'success' : 'warning',
        title: json.verification ? `${json.verification.newStatus}: ${json.verification.message}` : json.error || 'Checked',
      });
      await load();
    } finally {
      setCheckingId(null);
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Incoming payment resources and verification status. A webhook or customer claim never marks an order Paid without independent verification."
        actions={
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Incoming payment records ({orders.length})</CardTitle>
          <CardDescription>Click Verify to query the vendor wallet incoming payment resource directly</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {orders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CreditCard className="h-5 w-5" />}
                title="No incoming payments yet"
                description="Create an order to initialize an incoming payment on your receiving wallet."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order Ref</th>
                  <th className="px-4 py-3 font-semibold">Incoming Resource</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Received</th>
                  <th className="px-4 py-3 font-semibold">Verification Status</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {orders.map((o) => {
                  const inc = o.incomingPayments[0];
                  return (
                    <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">
                        {inc?.openPaymentsResourceId || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {inc
                          ? formatMinorString(inc.receivedAmountMinor, inc.assetCode, inc.assetScale)
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                        {new Date(o.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={checkingId === o.id}
                            onClick={() => reverify(o.id)}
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
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
