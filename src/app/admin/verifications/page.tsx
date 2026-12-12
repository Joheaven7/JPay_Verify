'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Eye, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { OrderEvidenceModal } from '@/components/admin/order-evidence-modal';

interface VerificationAttemptRow {
  id: string;
  orderId: string;
  triggerSource: string;
  outcome: string;
  expectedAmountMinor: string;
  observedAmountMinor: string;
  expectedCurrency: string;
  observedCurrency: string | null;
  createdAt: string;
  order: { orderReference: string; status: string };
  vendor: { businessName: string };
}

export default function AdminVerificationsPage() {
  const [attempts, setAttempts] = useState<VerificationAttemptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [q, setQ] = useState('');
  const [inspectId, setInspectId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then((d) => setAttempts(d.verificationAttempts || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return attempts.filter((a) => {
      if (outcomeFilter === 'VERIFIED' && a.outcome !== 'CONFIRMED') return false;
      if (outcomeFilter === 'FAILED' && a.outcome === 'CONFIRMED') return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          a.order.orderReference.toLowerCase().includes(s) ||
          a.vendor.businessName.toLowerCase().includes(s) ||
          a.outcome.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [attempts, outcomeFilter, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verification monitoring"
        description="Every independent verification attempt recorded by the Payment Verification Engine (read-only oversight)"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Verification attempts ({filtered.length})</CardTitle>
              <CardDescription>Admins can investigate failures but never bypass verification rules</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search reference or outcome…"
                  aria-label="Search verification attempts"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <div className="flex gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs">
                {[
                  ['ALL', 'All'],
                  ['VERIFIED', 'Verified'],
                  ['FAILED', 'Rejected / Held'],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setOutcomeFilter(k)}
                    className={`min-h-9 rounded-full px-3.5 font-semibold cursor-pointer ${
                      outcomeFilter === k ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<CheckSquare className="h-5 w-5" />} title="No matching verification attempts" description="Adjust your filter or run a test scenario." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Order Ref</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Trigger</th>
                  <th className="px-4 py-3 font-semibold">Outcome</th>
                  <th className="px-4 py-3 font-semibold">Order Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{a.order.orderReference}</td>
                    <td className="px-4 py-3">{a.vendor.businessName}</td>
                    <td className="px-4 py-3 font-mono">{a.triggerSource}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                          a.outcome === 'CONFIRMED'
                            ? 'bg-[var(--mint-wash)] text-[var(--verified-text)]'
                            : 'bg-[var(--clay-soft)] text-[var(--clay-text)]'
                        }`}
                      >
                        {a.outcome}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.order.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="xs" variant="outline" onClick={() => setInspectId(a.orderId)}>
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
