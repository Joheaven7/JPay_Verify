'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Printer, RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { BarChart, DonutChart, LineChart, type ChartDatum, type DonutSegment } from '@/components/charts/svg-charts';
import { formatMinorString } from '@/lib/utils';

export interface ReportsPayload {
  periodLabel: string;
  summary: {
    totalOrders: number;
    verifiedCount: number;
    pendingCount: number;
    failedCount: number;
    expiredCount: number;
    verifiedDisplayFormatted: string;
    verifiedSettlementFormatted: string;
    requestedDisplayFormatted: string;
  };
  charts: {
    trend: ChartDatum[];
    monthly: ChartDatum[];
    comparison: ChartDatum[];
    statusDistribution: DonutSegment[];
    providerDistribution: DonutSegment[];
  };
  extraMetrics?: Array<{ label: string; value: string | number; subtext?: string }>;
  filters: {
    vendors?: Array<{ id: string; name: string }>;
    providers: string[];
  };
  rows: Array<{
    id: string;
    orderReference: string;
    title: string;
    vendorName: string;
    studentName: string | null;
    providerName: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    settlementAmountMinor: string;
    settlementAssetCode: string;
    settlementAssetScale: number;
    status: string;
    createdAt: string;
    paidAt: string | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    totalRows: number;
    totalPages: number;
  };
}

export function ReportsView({
  apiBase,
  title,
  description,
  primaryTotalLabel,
  comparisonTitle,
  detailLinkPrefix,
}: {
  apiBase: string;
  title: string;
  description: string;
  primaryTotalLabel: string;
  comparisonTitle: string;
  detailLinkPrefix: string;
}) {
  const [range, setRange] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [provider, setProvider] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('range', range);
      if (range === 'custom' && fromDate) qs.set('from', fromDate);
      if (range === 'custom' && toDate) qs.set('to', toDate);
      if (status) qs.set('status', status);
      if (vendorId) qs.set('vendorId', vendorId);
      if (provider) qs.set('provider', provider);
      if (search.trim()) qs.set('q', search.trim());
      qs.set('page', String(page));
      qs.set('pageSize', '15');

      const res = await fetch(`${apiBase}?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not load report data.');
        return;
      }
      setData(json);
      setError(null);
    } catch {
      setError('Network error loading reports.');
    } finally {
      setLoading(false);
    }
  }, [apiBase, range, fromDate, toDate, status, vendorId, provider, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  function exportCsv() {
    if (!data?.rows.length) return;
    const header = [
      'Date',
      'Reference',
      'Title',
      'Vendor',
      'Provider',
      'Amount',
      'Currency',
      'Settlement',
      'SettlementAsset',
      'Status',
    ].join(',');
    const lines = data.rows.map((r) =>
      [
        r.createdAt,
        r.orderReference,
        `"${r.title.replace(/"/g, '""')}"`,
        `"${r.vendorName.replace(/"/g, '""')}"`,
        `"${r.providerName.replace(/"/g, '""')}"`,
        formatMinorString(r.displayAmountMinor, '', r.displayScale).trim(),
        r.displayCurrency,
        formatMinorString(r.settlementAmountMinor, '', r.settlementAssetScale).trim(),
        r.settlementAssetCode,
        r.status,
      ].join(',')
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jpay-report-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !data) return <DashboardSkeleton />;

  if (error) {
    return (
      <EmptyState
        title="Unable to load reports"
        description={error}
        action={
          <Button onClick={load} size="sm">
            Retry
          </Button>
        }
      />
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={`${description} · Period: ${data.periodLabel}`}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print / PDF
            </Button>
            <Button size="sm" onClick={exportCsv} disabled={data.rows.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      {/* Shared Filters */}
      <Card className="no-print">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {([
              ['today', 'Today'],
              ['7d', '7 days'],
              ['30d', '30 days'],
              ['90d', '90 days'],
              ['custom', 'Custom'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRange(key);
                  setPage(1);
                }}
                className={`min-h-10 rounded-full px-4 text-xs font-bold cursor-pointer transition-colors ${
                  range === key
                    ? 'bg-[var(--ink)] text-[var(--on-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}

            {range === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={fromDate}
                  aria-label="From date"
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
                />
                <span className="text-xs text-[var(--text-muted)]">to</span>
                <input
                  type="date"
                  value={toDate}
                  aria-label="To date"
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference or item…"
                aria-label="Search report records"
                className="min-h-11 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
              />
            </div>

            <select
              value={status}
              aria-label="Filter by status"
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
            >
              <option value="">All statuses</option>
              <option value="PAID">Verified (Paid)</option>
              <option value="AWAITING_PAYMENT">Awaiting payment</option>
              <option value="PAYMENT_PENDING">Payment pending</option>
              <option value="NOT_CONFIRMED">Not confirmed</option>
              <option value="PARTIAL">Partial</option>
              <option value="FAILED">Failed</option>
              <option value="DECLINED">Declined</option>
              <option value="EXPIRED">Expired</option>
            </select>

            {data.filters.vendors && (
              <select
                value={vendorId}
                aria-label="Filter by vendor"
                onChange={(e) => {
                  setVendorId(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All vendors</option>
                {data.filters.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={provider}
              aria-label="Filter by provider"
              onChange={(e) => {
                setProvider(e.target.value);
                setPage(1);
              }}
              className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
            >
              <option value="">All providers</option>
              {data.filters.providers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* KPI Summary Cards (Strictly verified PAID totals vs requested/pending/failed) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={primaryTotalLabel}
          value={data.summary.verifiedDisplayFormatted}
          subtext={`Settlement: ${data.summary.verifiedSettlementFormatted} (${data.summary.verifiedCount} verified)`}
          tone="success"
        />
        <StatCard
          label="Total records in filter"
          value={data.summary.totalOrders}
          subtext={`Requested volume: ${data.summary.requestedDisplayFormatted}`}
        />
        <StatCard
          label="Pending / in progress"
          value={data.summary.pendingCount}
          subtext="Excluded from verified totals"
          tone="warning"
        />
        <StatCard
          label="Failed / partial / expired"
          value={data.summary.failedCount + data.summary.expiredCount}
          subtext={`${data.summary.failedCount} failed or held · ${data.summary.expiredCount} expired`}
          tone="danger"
        />
      </section>

      {data.extraMetrics && data.extraMetrics.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.extraMetrics.map((m) => (
            <StatCard key={m.label} label={m.label} value={m.value} subtext={m.subtext} />
          ))}
        </section>
      )}

      {/* Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Verified payment trend</CardTitle>
            <CardDescription>Daily verified ETB totals for selected filters</CardDescription>
          </CardHeader>
          <CardContent>
            <LineChart data={data.charts.trend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment status distribution</CardTitle>
            <CardDescription>Verified vs pending, failed, and expired</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart segments={data.charts.statusDistribution} centerLabel="Orders" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly verified volume</CardTitle>
            <CardDescription>Aggregated by month from verified completed orders</CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={data.charts.monthly} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{comparisonTitle}</CardTitle>
            <CardDescription>Verified payment totals grouped by category</CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={data.charts.comparison} />
          </CardContent>
        </Card>
      </section>

      {/* Detailed Consistent Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Detailed report records</CardTitle>
              <CardDescription>
                Showing {data.rows.length} of {data.pagination.totalRows} matching records
              </CardDescription>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Page {data.pagination.page} of {Math.max(1, data.pagination.totalPages)}
            </span>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {data.rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No records match these filters"
                description="Try widening the date range or clearing the search filter."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{r.orderReference}</td>
                    <td className="px-4 py-3">{r.vendorName}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{r.title}</td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">
                      {formatMinorString(r.displayAmountMinor, r.displayCurrency, r.displayScale)}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{r.providerName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`${detailLinkPrefix}/${r.id}`}
                        className="font-bold text-[var(--verified-text)] hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {data.pagination.totalPages > 1 && (
        <div className="no-print flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= data.pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
