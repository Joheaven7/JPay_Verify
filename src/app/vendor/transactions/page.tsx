'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, FileText, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface TxRow {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paymentMode: string;
  paidAt: string | null;
  createdAt: string;
}

export default function VendorTransactionsPage() {
  const [orders, setOrders] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    fetch('/api/vendor/dashboard')
      .then((r) => r.json())
      .then((d) => setOrders(((d.orders || []) as TxRow[]).filter((o) => o.status === 'PAID')))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return orders;
    const s = q.toLowerCase();
    return orders.filter(
      (o) => o.orderReference.toLowerCase().includes(s) || o.title.toLowerCase().includes(s)
    );
  }, [orders, q]);

  function exportCsv() {
    if (!filtered.length) return;
    const rows = [
      'OrderReference,Title,AmountETB,Settlement,Mode,PaidAt',
      ...filtered.map((o) =>
        [
          o.orderReference,
          `"${o.title.replace(/"/g, '""')}"`,
          formatMinorString(o.displayAmountMinor, '', o.displayScale).trim(),
          formatMinorString(o.settlementAmountMinor, o.settlementAssetCode, o.settlementAssetScale),
          o.paymentMode,
          o.paidAt || o.createdAt,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jpay-vendor-verified-tx-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified transactions"
        description="Completed orders confirmed by your vendor wallet"
        actions={
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Verified history ({filtered.length})</CardTitle>
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search reference or item…"
                aria-label="Search verified transactions"
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="No verified transactions yet"
                description="Verified PAID transactions appear here after incoming payment confirmation."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Campus Amount</th>
                  <th className="px-4 py-3 font-semibold">Settlement</th>
                  <th className="px-4 py-3 font-semibold">Verification</th>
                  <th className="px-4 py-3 font-semibold">Confirmed at</th>
                  <th className="px-4 py-3 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                    <td className="px-4 py-3">{o.title}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-secondary)]">
                      {formatMinorString(
                        o.settlementAmountMinor,
                        o.settlementAssetCode,
                        o.settlementAssetScale
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {o.paidAt ? new Date(o.paidAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/receipt/${o.id}`}
                        className="font-bold text-[var(--verified-text)] hover:underline"
                      >
                        Open receipt
                      </Link>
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
