'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Webhook } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';

interface WebhookRow {
  id: string;
  externalEventId: string;
  eventType: string;
  resourceId: string | null;
  signatureValid: boolean;
  processed: boolean;
  processingError: string | null;
  attempts: number;
  receivedAt: string;
}

export default function AdminWebhooksPage() {
  const [events, setEvents] = useState<WebhookRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [sigFilter, setSigFilter] = useState('ALL');

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then((d) => setEvents(d.webhookEvents || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return events.filter((w) => {
      if (sigFilter === 'VALID' && !w.signatureValid) return false;
      if (sigFilter === 'INVALID' && w.signatureValid) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          w.externalEventId.toLowerCase().includes(s) ||
          w.eventType.toLowerCase().includes(s) ||
          (w.resourceId || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [events, sigFilter, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Webhook monitoring"
        description="Signed Rafiki webhook deliveries (secrets, raw headers, and sensitive payloads redacted)"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Webhook events ({filtered.length})</CardTitle>
              <CardDescription>Events trigger independent verification rather than directly marking Paid</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search event ID or type…"
                  aria-label="Search webhook events"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <select
                value={sigFilter}
                aria-label="Filter webhook signature"
                onChange={(e) => setSigFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="ALL">All signatures</option>
                <option value="VALID">Signature valid</option>
                <option value="INVALID">Signature invalid</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Webhook className="h-5 w-5" />} title="No webhook events recorded" description="Signed Rafiki webhook events appear here once delivered." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Received</th>
                  <th className="px-4 py-3 font-semibold">Event ID</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Signature</th>
                  <th className="px-4 py-3 font-semibold">Processed</th>
                  <th className="px-4 py-3 font-semibold">Error / Retries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((w) => (
                  <tr key={w.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(w.receivedAt).toLocaleString()}
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 font-mono font-bold">
                      {w.externalEventId}
                    </td>
                    <td className="px-4 py-3 font-mono">{w.eventType}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                          w.signatureValid
                            ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                            : 'bg-[var(--clay-soft)] text-[var(--clay-text)]'
                        }`}
                      >
                        {w.signatureValid ? 'VALID' : 'INVALID'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono">{w.processed ? 'Processed' : 'Pending/Failed'}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {w.processingError ? w.processingError : `${w.attempts} attempt(s)`}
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
