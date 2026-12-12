'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: 'STUDENT' | 'VENDOR' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  studentProfile?: { studentIdNumber: string; department: string; campus: string } | null;
}

export default function AdminUsersPage() {
  const { pushToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<AdminUserRow | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/dashboard');
    const json = await res.json();
    if (res.ok) setUsers(json.users || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.isActive) return false;
      if (statusFilter === 'INACTIVE' && u.isActive) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          u.fullName.toLowerCase().includes(s) ||
          u.email.toLowerCase().includes(s) ||
          u.id.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, q]);

  async function toggleUserActive(u: AdminUserRow) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const json = await res.json();
    setConfirmToggle(null);
    if (!res.ok) {
      pushToast({ tone: 'error', title: json.error || 'Could not update user status.' });
    } else {
      pushToast({
        tone: 'success',
        title: `${u.fullName} ${!u.isActive ? 'activated' : 'deactivated'}.`,
      });
      await load();
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="User management"
        description="Inspect platform users and activate or deactivate accounts with audit logging"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle>Users ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search name, email, ID…"
                  aria-label="Search users"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <select
                value={roleFilter}
                aria-label="Filter by role"
                onChange={(e) => setRoleFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All roles</option>
                <option value="STUDENT">Student</option>
                <option value="VENDOR">Vendor</option>
                <option value="ADMIN">Admin</option>
              </select>
              <select
                value={statusFilter}
                aria-label="Filter by status"
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Deactivated</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Users className="h-5 w-5" />} title="No users found" description="Try clearing your search or role filter." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Full Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-bold">{u.fullName}</td>
                    <td className="px-4 py-3 font-mono">{u.email}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.isActive ? 'APPROVED' : 'SUSPENDED'} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="xs" variant="outline" onClick={() => setSelected(u)}>
                          Details
                        </Button>
                        <Button
                          size="xs"
                          variant={u.isActive ? 'danger' : 'primary'}
                          onClick={() => setConfirmToggle(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.fullName || 'User details'}>
        {selected && (
          <dl className="divide-y divide-[var(--border-subtle)] text-xs">
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--text-muted)]">User ID</dt>
              <dd className="font-mono">{selected.id}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--text-muted)]">Email</dt>
              <dd className="font-mono">{selected.email}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--text-muted)]">Role</dt>
              <dd><StatusBadge status={selected.role} /></dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--text-muted)]">Account status</dt>
              <dd>{selected.isActive ? 'Active' : 'Deactivated'}</dd>
            </div>
            {selected.studentProfile && (
              <>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[var(--text-muted)]">Student ID</dt>
                  <dd className="font-mono">{selected.studentProfile.studentIdNumber}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[var(--text-muted)]">Department</dt>
                  <dd>{selected.studentProfile.department}</dd>
                </div>
              </>
            )}
          </dl>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        title={confirmToggle?.isActive ? 'Deactivate user account?' : 'Activate user account?'}
        subtitle="This action is recorded in the immutable audit log."
      >
        {confirmToggle && (
          <div className="space-y-4 text-xs">
            <p>
              Confirm changing status for <strong>{confirmToggle.fullName}</strong> ({confirmToggle.email}).
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmToggle(null)}>
                Cancel
              </Button>
              <Button
                variant={confirmToggle.isActive ? 'danger' : 'primary'}
                size="sm"
                onClick={() => toggleUserActive(confirmToggle)}
              >
                Confirm
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
