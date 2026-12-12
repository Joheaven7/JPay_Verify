'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Search, Store, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';

interface AdminVendorRow {
  id: string;
  businessName: string;
  category: string;
  campusLocation: string;
  status: string;
  owner: { email: string; fullName: string };
  _count: { orders: number };
}

export default function AdminVendorsPage() {
  const { pushToast } = useToast();
  const [vendors, setVendors] = useState<AdminVendorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/dashboard');
    const json = await res.json();
    if (res.ok) setVendors(json.vendors || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return vendors.filter((v) => {
      if (statusFilter && v.status !== statusFilter) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          v.businessName.toLowerCase().includes(s) ||
          v.campusLocation.toLowerCase().includes(s) ||
          v.owner.email.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [vendors, statusFilter, q]);

  async function setVendorStatus(id: string, status: 'APPROVED' | 'SUSPENDED') {
    const res = await fetch(`/api/admin/vendors/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({ tone: 'error', title: json.error || 'Vendor update failed.' });
    } else {
      pushToast({ tone: status === 'APPROVED' ? 'success' : 'warning', title: `Vendor ${status}.` });
      await load();
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendor management"
        description="Approve pending campus vendors, suspend accounts, or inspect vendor details"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Vendors ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search business or owner…"
                  aria-label="Search vendors"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                aria-label="Filter vendor status"
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All statuses</option>
                <option value="PENDING">Pending approval</option>
                <option value="APPROVED">Approved</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Store className="h-5 w-5" />} title="No matching vendors" description="Adjust your search or status filter." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Business</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-bold">
                      <Link href={`/admin/vendors/${v.id}`} className="hover:text-[var(--verified-text)] hover:underline">
                        {v.businessName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{v.campusLocation}</td>
                    <td className="px-4 py-3 font-mono">{v.owner.email}</td>
                    <td className="px-4 py-3 font-mono">{v._count.orders}</td>
                    <td className="px-4 py-3"><StatusBadge status={v.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {v.status !== 'APPROVED' ? (
                          <Button size="xs" onClick={() => setVendorStatus(v.id, 'APPROVED')}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        ) : (
                          <Button size="xs" variant="outline" onClick={() => setVendorStatus(v.id, 'SUSPENDED')}>
                            <XCircle className="h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        )}
                        <Link href={`/admin/vendors/${v.id}`} className="font-bold text-[var(--verified-text)] hover:underline">
                          Inspect
                        </Link>
                      </div>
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
