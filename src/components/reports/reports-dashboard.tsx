'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

type ReportsRole = 'student' | 'vendor' | 'admin';
type ReportRecord = {
  id: string;
  reference: string;
  title: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
  requestedMinor: string;
  requestedCurrency: string;
  requestedScale: number;
  vendorName: string;
  vendorId: string;
  receivedMinor: string | null;
  receivedCurrency: string | null;
  receivedScale: number | null;
  providerName: string | null;
  verificationOutcome: string | null;
};
type ReportsData = {
  role: string;
  range: { from: string; to: string; timezone: string };
  summary: { totalOrders: number; verifiedOrders: number; pendingOrders: number; failedOrders: number; expiredOrders: number };
  statusCounts: Array<{ status: string; count: number }>;
  verifiedReceipts: Array<{ assetCode: string; assetScale: number; receivedMinor: string; count: number }>;
  timeline: Array<{ day: string; orderCount: number; verifiedCount: number; receivedMinor: string; assetCode: string | null; assetScale: number | null }>;
  providerUsage: Array<{ name: string; count: number }>;
  vendorSpending: Array<{ vendorId: string; vendorName: string; assetCode: string; assetScale: number; receivedMinor: string; count: number }>;
  records: ReportRecord[];
  recordsLimit: number;
  admin?: {
    usersByRole: Array<{ role: string; count: number }>;
    userTimeline: Array<{ day: string; role: string; count: number }>;
    verificationPerformance: Array<{ outcome: string; count: number }>;
    webhooks: Array<{ id: string; externalEventId: string; eventType: string; signatureValid: boolean; processed: boolean; processingError: string | null; receivedAt: string; attempts: number }>;
    auditActivity: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string; actorUser: { email: string; role: string } | null }>;
  };
};

const rangeDays: Record<string, number> = { today: 1, '7d': 7, '30d': 30, '90d': 90 };
const statusColors: Record<string, string> = {
  PAID: '#138A78', AWAITING_PAYMENT: '#6DA9CC', PAYMENT_PENDING: '#E9B949',
  AUTHORIZATION_REQUIRED: '#E9B949', AUTHORIZED: '#6DA9CC', PROCESSING: '#6DA9CC',
  FAILED: '#D64545', DECLINED: '#D64545', PARTIAL: '#C56C56', EXPIRED: '#94A3B8',
  NOT_CONFIRMED: '#C56C56', CREATED: '#64748B', REFUNDED: '#94A3B8', REFUND_PENDING: '#E9B949',
};

function localDateInput(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateBounds(days: number) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - (days - 1));
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { from: localDateInput(start), to: localDateInput(end) };
}

function downloadCsv(records: ReportRecord[], role: ReportsRole) {
  const fields: Array<keyof ReportRecord> = ['createdAt', 'reference', 'vendorName', 'title', 'requestedMinor', 'requestedCurrency', 'status', 'receivedMinor', 'receivedCurrency', 'providerName', 'verificationOutcome'];
  const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = [fields.join(','), ...records.map((record) => fields.map((field) => quote(record[field])).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `jpay-${role}-reports.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function LineChart({ points }: { points: Array<{ day: string; value: number }> }) {
  if (!points.length || points.every((point) => point.value === 0)) {
    return <EmptyState title="No activity in this period" description="Choose another date range to see activity." />;
  }
  const max = Math.max(1, ...points.map((point) => point.value));
  const coordinates = points.map((point, index) => {
    const x = points.length === 1 ? 50 : 8 + index * (84 / (points.length - 1));
    const y = 86 - (point.value / max) * 72;
    return `${x},${y}`;
  }).join(' ');
  return <div className="space-y-2">
    <svg viewBox="0 0 100 100" role="img" aria-label="Verified payments by day" className="h-52 w-full overflow-visible">
      {[14, 38, 62, 86].map((y) => <line key={y} x1="5" x2="95" y1={y} y2={y} stroke="var(--border-subtle)" strokeDasharray="1 2" />)}
      <polyline points={coordinates} fill="none" stroke="#138A78" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {points.map((point, index) => {
        const [cx, cy] = coordinates.split(' ')[index].split(',');
        return <circle key={point.day} cx={cx} cy={cy} r="1.4" fill="#138A78"><title>{point.day}: {point.value} verified</title></circle>;
      })}
    </svg>
    <div className="flex justify-between text-[10px] text-[var(--text-muted)]"><span>{points[0].day}</span><span>{points[Math.floor(points.length / 2)]?.day}</span><span>{points.at(-1)?.day}</span></div>
  </div>;
}

function BarChart({ rows, labelKey, valueKey, formatValue }: {
  rows: Array<Record<string, string | number>>;
  labelKey: string;
  valueKey: string;
  formatValue?: (value: number, row: Record<string, string | number>) => string;
}) {
  if (!rows.length) return <EmptyState title="No report data yet" description="Records will appear here when transactions match this range." />;
  const max = Math.max(1, ...rows.map((row) => Number(row[valueKey] ?? 0)));
  return <div className="space-y-3">
    {rows.slice(0, 8).map((row, index) => {
      const value = Number(row[valueKey] ?? 0);
      return <div key={`${String(row[labelKey])}-${index}`}>
        <div className="mb-1 flex items-center justify-between gap-3 text-xs"><span className="truncate text-[var(--text-secondary)]">{String(row[labelKey])}</span><strong className="font-mono">{formatValue ? formatValue(value, row) : value}</strong></div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]"><div className="h-full rounded-full bg-[var(--verified)]" style={{ width: `${Math.max(value ? 2 : 0, (value / max) * 100)}%` }} /></div>
      </div>;
    })}
  </div>;
}

function StatusDonut({ rows }: { rows: Array<{ status: string; count: number }> }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (!total) return <EmptyState title="No payment statuses" description="Status distribution appears when orders exist in this period." />;
  let cursor = 0;
  const stops = rows.map((row) => {
    const start = cursor;
    cursor += (row.count / total) * 100;
    return `${statusColors[row.status] ?? '#64748B'} ${start}% ${cursor}%`;
  }).join(', ');
  return <div className="flex flex-col items-center gap-5 sm:flex-row">
    <div className="relative h-36 w-36 shrink-0 rounded-full" style={{ background: `conic-gradient(${stops})` }} aria-label={`Payment statuses, ${total} orders`}>
      <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-[var(--bg-surface)]"><strong className="font-mono text-xl">{total}</strong><span className="text-[10px] text-[var(--text-muted)]">orders</span></div>
    </div>
    <ul className="grid w-full grid-cols-2 gap-2 text-xs">{rows.map((row) => <li key={row.status} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: statusColors[row.status] ?? '#64748B' }} /><span className="truncate text-[var(--text-secondary)]">{row.status.replaceAll('_', ' ')}</span><strong className="ml-auto font-mono">{row.count}</strong></li>)}</ul>
  </div>;
}

export function ReportsDashboard({ role }: { role: ReportsRole }) {
  const { pushToast } = useToast();
  const [period, setPeriod] = useState('30d');
  const [customRange, setCustomRange] = useState(() => dateBounds(30));
  const [status, setStatus] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [provider, setProvider] = useState('');
  const [currency, setCurrency] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const bounds = period === 'custom' ? customRange : dateBounds(rangeDays[period] ?? 30);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ scope: role, from: new Date(`${bounds.from}T00:00:00`).toISOString(), to: new Date(`${bounds.to}T00:00:00`).toISOString() });
    if (status) params.set('status', status);
    if (provider) params.set('provider', provider);
    if (currency) params.set('currency', currency);
    if (role === 'admin' && vendorId) params.set('vendorId', vendorId);
    if (role === 'admin' && studentId) params.set('studentId', studentId);
    try {
      const response = await fetch(`/api/reports?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Reports could not be loaded.');
      setData(result);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Reports could not be loaded.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [role, bounds.from, bounds.to, status, provider, currency, vendorId, studentId, refreshKey]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => setPage(1), [status, provider, currency, search, period, vendorId, studentId]);

  const assetOptions = data?.verifiedReceipts ?? [];
  const filteredRecords = useMemo(() => (data?.records ?? []).filter((record) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${record.reference} ${record.vendorName} ${record.title}`.toLowerCase().includes(q);
  }), [data, search]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const visibleRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);
  const title = role === 'student' ? 'My payment reports' : role === 'vendor' ? 'Business & payment reports' : 'Platform reports';

  if (loading && !data) return <DashboardSkeleton />;
  if (error && !data) return <div role="alert" className="rounded-2xl border border-[var(--clay-border)] bg-[var(--clay-soft)] p-5 text-sm text-[var(--clay-text)]">{error}<Button className="ml-3" size="sm" variant="outline" onClick={() => setRefreshKey((value) => value + 1)}>Retry</Button></div>;
  if (!data) return null;

  const currencyBreakdown = currency ? assetOptions.filter((item) => item.assetCode === currency) : assetOptions;
  const spendRows = data.vendorSpending.filter((item) => !currency || item.assetCode === currency).map((item) => ({
    vendorName: item.vendorName,
    receivedMinor: Number(item.receivedMinor),
    assetCode: item.assetCode,
    assetScale: item.assetScale,
  })).sort((a, b) => b.receivedMinor - a.receivedMinor);
  const trendByDay = new Map<string, number>();
  for (const row of data.timeline) trendByDay.set(row.day, Math.max(trendByDay.get(row.day) ?? 0, row.verifiedCount));
  const timeline = Array.from(trendByDay, ([day, value]) => ({ day, value }));
  const roleAdmin = data.admin;
  const userGrowthRows = roleAdmin?.usersByRole.map((item) => ({ role: item.role, count: item.count })) ?? [];
  const verificationRows = roleAdmin?.verificationPerformance.map((item) => ({ outcome: item.outcome, count: item.count })) ?? [];
  const verifiedSummary = currencyBreakdown.reduce((sum, item) => sum + BigInt(item.receivedMinor), 0n).toString();

  return <div className="space-y-6">
    <header className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end">
      <div><h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-[var(--text-secondary)]">Data from {new Date(data.range.from).toLocaleDateString()} to {new Date(data.range.to).toLocaleDateString()} ({data.range.timezone}). Verified totals use completed, consumed vendor incoming payments.</p></div>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><RefreshCw className="h-4 w-4" />Refresh</Button><Button size="sm" variant="outline" onClick={() => downloadCsv(data.records, role)} disabled={!data.records.length}><Download className="h-4 w-4" />Export latest {data.records.length}</Button><Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button></div>
    </header>

    <Card><CardHeader><CardTitle>Report filters</CardTitle><CardDescription>Filters apply to the summary, charts, and matching records.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-semibold text-[var(--text-secondary)]">Date range<select value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"><option value="today">Today</option><option value="7d">7 days</option><option value="30d">30 days</option><option value="90d">90 days</option><option value="custom">Custom</option></select></label>
      {period === 'custom' && <><label className="text-xs font-semibold text-[var(--text-secondary)]">From<input type="date" value={customRange.from} max={customRange.to} onChange={(event) => setCustomRange((value) => ({ ...value, from: event.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3" /></label><label className="text-xs font-semibold text-[var(--text-secondary)]">To (exclusive)<input type="date" value={customRange.to} min={customRange.from} onChange={(event) => setCustomRange((value) => ({ ...value, to: event.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3" /></label></>}
      <label className="text-xs font-semibold text-[var(--text-secondary)]">Payment status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"><option value="">All statuses</option>{data.statusCounts.map((item) => <option key={item.status} value={item.status}>{item.status.replaceAll('_', ' ')}</option>)}</select></label>
      <label className="text-xs font-semibold text-[var(--text-secondary)]">Asset/currency<select value={currency} onChange={(event) => setCurrency(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"><option value="">All received assets</option>{assetOptions.map((item) => <option key={`${item.assetCode}-${item.assetScale}`} value={item.assetCode}>{item.assetCode} (scale {item.assetScale})</option>)}</select></label>
      <label className="text-xs font-semibold text-[var(--text-secondary)]">Provider<select value={provider} onChange={(event) => setProvider(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"><option value="">All providers</option>{data.providerUsage.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
      {role === 'admin' && <><label className="text-xs font-semibold text-[var(--text-secondary)]">Vendor ID<input value={vendorId} onChange={(event) => setVendorId(event.target.value)} placeholder="Filter by vendor ID" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3" /></label><label className="text-xs font-semibold text-[var(--text-secondary)]">Student ID<input value={studentId} onChange={(event) => setStudentId(event.target.value)} placeholder="Filter by student ID" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3" /></label></>}
      {role !== 'admin' && <label className="text-xs font-semibold text-[var(--text-secondary)]">Search records<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Reference, vendor, or title" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3" /></label>}
    </CardContent></Card>

    {error && <div role="alert" className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-sm text-[var(--amber-text)]">{error} Showing the last successfully loaded report.</div>}
    {loading && <p aria-live="polite" className="text-xs text-[var(--text-muted)]">Updating report…</p>}

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Orders in period" value={data.summary.totalOrders} subtext="Payment requests created" />
      <StatCard label="Verified payments" value={data.summary.verifiedOrders} subtext="Independently verified orders" tone="success" />
      <StatCard label="Pending" value={data.summary.pendingOrders} subtext="Not yet verified as paid" tone="warning" />
      <StatCard label="Failed / expired" value={data.summary.failedOrders + data.summary.expiredOrders} subtext={`${data.summary.failedOrders} failed · ${data.summary.expiredOrders} expired`} tone="danger" />
    </section>

    <section className="grid gap-5 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>{role === 'vendor' ? 'Verified payment activity' : role === 'admin' ? 'Platform payment activity' : 'Payment activity'}</CardTitle><CardDescription>Verified order count by day. The line does not add amounts from different assets.</CardDescription></CardHeader><CardContent><LineChart points={timeline} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Payment status</CardTitle><CardDescription>Order counts for the selected period</CardDescription></CardHeader><CardContent><StatusDonut rows={data.statusCounts} /></CardContent></Card>
      {role === 'student' && <Card><CardHeader><CardTitle>Spending by vendor</CardTitle><CardDescription>Actual received amounts on verified payments, grouped by asset</CardDescription></CardHeader><CardContent>{spendRows.length ? <BarChart rows={spendRows as unknown as Array<Record<string, string | number>>} labelKey="vendorName" valueKey="receivedMinor" formatValue={(value, row) => formatMinorString(String(Math.round(value)), String(row.assetCode), Number(row.assetScale))} /> : <EmptyState title="No verified spending" description="Completed payments appear here after independent verification." />}</CardContent></Card>}
      {role === 'vendor' && <Card><CardHeader><CardTitle>Orders by status</CardTitle><CardDescription>Counts are based on vendor-owned order records.</CardDescription></CardHeader><CardContent><BarChart rows={data.statusCounts.map((row) => ({ status: row.status.replaceAll('_', ' '), count: row.count }))} labelKey="status" valueKey="count" /></CardContent></Card>}
      {role === 'admin' && <Card><CardHeader><CardTitle>New user registrations</CardTitle><CardDescription>Accounts created by role in this period</CardDescription></CardHeader><CardContent><BarChart rows={userGrowthRows} labelKey="role" valueKey="count" /></CardContent></Card>}
      {role === 'admin' && <Card><CardHeader><CardTitle>Verification performance</CardTitle><CardDescription>Attempts are reported separately from completed payments.</CardDescription></CardHeader><CardContent><BarChart rows={verificationRows} labelKey="outcome" valueKey="count" /></CardContent></Card>}
      {role !== 'student' && <Card><CardHeader><CardTitle>Provider usage</CardTitle><CardDescription>Completed order counts grouped by recorded sender wallet provider</CardDescription></CardHeader><CardContent><BarChart rows={data.providerUsage.map((row) => ({ provider: row.name, count: row.count }))} labelKey="provider" valueKey="count" /></CardContent></Card>}
    </section>

    {role === 'admin' && roleAdmin && <section className="grid gap-5 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Webhook activity</CardTitle><CardDescription>Safe event metadata; payloads, signatures, and secrets are not exposed.</CardDescription></CardHeader><CardContent className="overflow-x-auto p-0"><table className="w-full min-w-[620px] text-left text-xs"><thead className="bg-[var(--bg-subtle)] text-[var(--text-muted)]"><tr><th className="px-4 py-3">Event</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Signature</th><th className="px-4 py-3">Processing</th><th className="px-4 py-3">Attempts</th></tr></thead><tbody className="divide-y divide-[var(--border-subtle)]">{roleAdmin.webhooks.map((event) => <tr key={event.id}><td className="px-4 py-3"><span className="block font-semibold">{event.eventType}</span><span className="font-mono text-[10px] text-[var(--text-muted)]">{event.externalEventId}</span></td><td className="px-4 py-3">{new Date(event.receivedAt).toLocaleString()}</td><td className="px-4 py-3">{event.signatureValid ? 'Valid' : 'Invalid'}</td><td className="px-4 py-3">{event.processed ? 'Processed' : event.processingError || 'Pending'}</td><td className="px-4 py-3">{event.attempts}</td></tr>)}</tbody></table>{!roleAdmin.webhooks.length && <EmptyState title="No webhooks in this period" description="Webhook events appear when the configured endpoint receives a notification." />}</CardContent></Card>
      <Card><CardHeader><CardTitle>Recent audit activity</CardTitle><CardDescription>Administrative actions recorded during this period</CardDescription></CardHeader><CardContent className="space-y-2">{roleAdmin.auditActivity.map((event) => <div key={event.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"><div><strong>{event.action}</strong><p className="text-[var(--text-muted)]">{event.entityType} · {event.actorUser?.email ?? 'System'}</p></div><time className="text-[var(--text-muted)]">{new Date(event.createdAt).toLocaleString()}</time></div>)}{!roleAdmin.auditActivity.length && <EmptyState title="No audit events" description="No events were recorded during this reporting period." />}</CardContent></Card>
    </section>}

    <Card><CardHeader><CardTitle>{role === 'student' ? 'Payment history' : role === 'vendor' ? 'Orders and transactions' : 'Platform records'}</CardTitle><CardDescription>Latest {data.records.length} matching records (server limit {data.recordsLimit}). Only the authorized role scope is included.</CardDescription><div className="flex flex-wrap items-center justify-between gap-3 pt-3"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reference, vendor, or item" className="min-h-11 min-w-[220px] flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs" /><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button><span className="text-xs text-[var(--text-muted)]">{page} / {pageCount}</span><Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div></CardHeader><CardContent className="overflow-x-auto p-0">{visibleRecords.length ? <table className="w-full min-w-[800px] text-left text-xs"><thead className="bg-[var(--bg-subtle)] text-[var(--text-muted)]"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Vendor / item</th><th className="px-4 py-3">Requested</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Status / verification</th></tr></thead><tbody className="divide-y divide-[var(--border-subtle)]">{visibleRecords.map((record) => <tr key={record.id}><td className="px-4 py-3">{new Date(record.createdAt).toLocaleDateString()}</td><td className="px-4 py-3 font-mono font-semibold">{record.reference}</td><td className="px-4 py-3"><span className="block font-semibold">{record.vendorName}</span><span className="text-[var(--text-muted)]">{record.title}</span></td><td className="px-4 py-3 font-mono">{formatMinorString(record.requestedMinor, record.requestedCurrency, record.requestedScale)}</td><td className="px-4 py-3 font-mono">{record.receivedMinor !== null && record.receivedCurrency && record.receivedScale !== null ? formatMinorString(record.receivedMinor, record.receivedCurrency, record.receivedScale) : '—'}</td><td className="px-4 py-3">{record.providerName ?? 'Not recorded'}</td><td className="px-4 py-3"><StatusBadge status={record.status} />{record.verificationOutcome && <span className="mt-1 block text-[10px] text-[var(--text-muted)]">{record.verificationOutcome}</span>}</td></tr>)}</tbody></table> : <EmptyState title="No matching report records" description="Change the dates or filters to include other transactions." />}</CardContent></Card>
  </div>;
}
