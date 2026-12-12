'use client';

import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  studentProfile?: {
    studentIdNumber: string;
    department: string;
    campus: string;
  } | null;
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then((d) => {
        const list = ((d.users || []) as StudentRow[]).filter((u) => u.role === 'STUDENT');
        setStudents(list);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (statusFilter === 'ACTIVE' && !s.isActive) return false;
      if (statusFilter === 'INACTIVE' && s.isActive) return false;
      if (q.trim()) {
        const needle = q.toLowerCase();
        return (
          s.fullName.toLowerCase().includes(needle) ||
          s.email.toLowerCase().includes(needle) ||
          (s.studentProfile?.studentIdNumber || '').toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [students, statusFilter, q]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student accounts"
        description="Registered Jimma University student identities and enrollment profiles"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Students ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search student ID, name, email…"
                  aria-label="Search students"
                  className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                aria-label="Filter student status"
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold"
              >
                <option value="">All</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Deactivated</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="No student accounts match" description="Try adjusting your search query." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student ID</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Campus</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-4 py-3 font-mono font-bold">
                      {s.studentProfile?.studentIdNumber || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold">{s.fullName}</p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">{s.email}</p>
                    </td>
                    <td className="px-4 py-3">{s.studentProfile?.department || '—'}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {s.studentProfile?.campus || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.isActive ? 'APPROVED' : 'SUSPENDED'} />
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
