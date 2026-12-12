'use client';

import { useEffect, useState } from 'react';
import { Lock, Save, UserCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';

export default function StudentProfilePage() {
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('STUDENT');
  const [isActive, setIsActive] = useState(true);
  const [studentIdNumber, setStudentIdNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [campus, setCampus] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    fetch('/api/profile')
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setEmail(d.user.email || '');
          setRole(d.user.role || 'STUDENT');
          setIsActive(Boolean(d.user.isActive));
          setFullName(d.user.fullName || '');
          setStudentIdNumber(d.user.studentProfile?.studentIdNumber || '');
          setDepartment(d.user.studentProfile?.department || '');
          setCampus(d.user.studentProfile?.campus || '');
          setPhoneNumber(d.user.studentProfile?.phoneNumber || '');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, department, campus, phoneNumber }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: json.error || 'Could not save profile.' });
      } else {
        pushToast({ tone: 'success', title: 'Profile updated.' });
      }
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: json.error || 'Could not update password.' });
      } else {
        pushToast({ tone: 'success', title: 'Password updated.' });
        setCurrentPassword('');
        setNewPassword('');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student profile"
        description="Manage your campus identity and account security"
        badges={
          <>
            <StatusBadge status={role} />
            <StatusBadge status={isActive ? 'APPROVED' : 'SUSPENDED'} />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-[var(--verified-text)]" />
              Account information
            </CardTitle>
            <CardDescription>Role and Student ID cannot be modified from self-service</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Email</label>
                  <input disabled value={email} className="min-h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 font-mono opacity-75" />
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Student ID</label>
                  <input disabled value={studentIdNumber} className="min-h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 font-mono opacity-75" />
                </div>
              </div>
              <div>
                <label htmlFor="sp-name" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Full name</label>
                <input id="sp-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sp-dept" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Department</label>
                  <input id="sp-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
                </div>
                <div>
                  <label htmlFor="sp-phone" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Phone</label>
                  <input id="sp-phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
                </div>
              </div>
              <div>
                <label htmlFor="sp-campus" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Campus</label>
                <input id="sp-campus" value={campus} onChange={(e) => setCampus(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
              </div>
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                Save profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--verified-text)]" />
              Change password
            </CardTitle>
            <CardDescription>Minimum 8 characters required</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4 text-xs">
              <div>
                <label htmlFor="sp-curr-pw" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">Current password</label>
                <input id="sp-curr-pw" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
              </div>
              <div>
                <label htmlFor="sp-new-pw" className="mb-1.5 block font-semibold text-[var(--text-secondary)]">New password</label>
                <input id="sp-new-pw" type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm" />
              </div>
              <Button type="submit" variant="secondary" disabled={saving}>
                Update password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
