'use client';

import { useEffect, useMemo, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  previousState: string | null;
  newState: string | null;
  createdAt: string;
  actorUser: { email: string; role: string } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then((d) => setLogs(d.auditLogs || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return logs.filter((a) => {
      if (category === 'ALERTS') {
        const alert =
          a.action.includes('BLOCKED') ||
          a.action.includes('FAILED') ||
          a.action.includes('REJECTED');
        if (!alert) return false;
      } else if (category === 'VENDOR' && !a.action.includes('VENDOR')) {
        return false;
      } else if (category === 'AUTH' && !a.action.includes('LOGIN') && !a.action.includes('USER_')) {
        return false;
      } else if (category === 'CONFIG' && !a.action.includes('CONFIG')) {
        return false;
      }
      if (dateFrom && new Date(a.createdAt) < new Date(dateFrom)) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          a.action.toLowerCase().includes(s) ||
          a.entityId.toLowerCase().includes(s) ||
          (a.actorUser?.email || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [logs, category, dateFrom, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description="Immutable security and administrative event trail (read-only)"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Audit trail ({filtered.length})</CardTitle>
              <CardDescription>Filter by actor, action category, or date</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search action, actor, or entity…"
                  aria-label="Search audit logs"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filter audit logs from date"
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <select
                value={category}
                aria-label="Filter action category"
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="ALL">All actions</option>
                <option value="ALERTS">Security alerts</option>
                <option value="VENDOR">Vendor actions</option>
                <option value="AUTH">Auth &amp; Users</option>
                <option value="CONFIG">Config changes</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)] p-0 text-xs">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<ScrollText className="h-5 w-5" />} title="No matching audit entries" description="Try clearing your search or category filter." />
            </div>
          ) : (
            filtered.map((a) => {
              const isAlert =
                a.action.includes('BLOCKED') ||
                a.action.includes('FAILED') ||
                a.action.includes('REJECTED');
              return (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                  <div>
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        isAlert
                          ? 'bg-[var(--clay-soft)] text-[var(--clay-text)]'
                          : 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                      }`}
                    >
                      {a.action}
                    </span>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      <span className="font-mono">{a.entityType}:{a.entityId}</span> · Actor:{' '}
                      <strong>{a.actorUser?.email || 'SYSTEM'}</strong>
                      {a.previousState || a.newState
                        ? ` (${a.previousState ?? '—'} → ${a.newState ?? '—'})`
                        : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
