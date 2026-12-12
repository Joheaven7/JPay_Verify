'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, ListOrdered, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface TxOrder {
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
  paidAt: string | null;
  createdAt: string;
  vendor: { businessName: string };
  incomingPayments: Array<{ completed: boolean; openPaymentsResourceId: string }>;
}

export default function StudentTransactionsPage() {
  const [orders, setOrders] = useState<TxOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (verifiedOnly && o.status !== 'PAID') return false;
      if (dateFrom && new Date(o.createdAt) < new Date(dateFrom)) return false;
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
  }, [orders, verifiedOnly, dateFrom, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function exportCsv() {
    if (!filtered.length) return;
    const rows = [
      'Reference,Vendor,Item,AmountETB,Settlement,Status,VerifiedCompleted,Date',
      ...filtered.map((o) =>
        [
          o.orderReference,
          `"${o.vendor.businessName.replace(/"/g, '""')}"`,
          `"${o.title.replace(/"/g, '""')}"`,
          formatMinorString(o.displayAmountMinor, '', o.displayScale).trim(),
          formatMinorString(o.settlementAmountMinor, o.settlementAssetCode, o.settlementAssetScale),
          o.status,
          o.status === 'PAID' ? 'YES' : 'NO',
          o.paidAt || o.createdAt,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jpay-student-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Independently verified completed transactions separated from unconfirmed payment requests"
        actions={
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Transaction ledger ({filtered.length})</CardTitle>
              <CardDescription>
                Toggle to inspect only completed, vendor-verified transactions or all requests
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search reference…"
                  aria-label="Search transactions"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter from date"
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <label className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => {
                    setVerifiedOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-[var(--verified)]"
                />
                Verified only
              </label>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {paged.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ListOrdered className="h-5 w-5" />}
                title="No matching transactions"
                description="Verified transactions appear here once a vendor wallet confirms your payment."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Campus Amount</th>
                  <th className="px-4 py-3 font-semibold">Settlement</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {paged.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(o.paidAt || o.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{o.orderReference}</td>
                    <td className="px-4 py-3">{o.vendor.businessName}</td>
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
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/student/payments/${o.id}`}
                        className="font-bold text-[var(--verified-text)] hover:underline"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="font-mono text-xs">{page} / {totalPages}</span>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
