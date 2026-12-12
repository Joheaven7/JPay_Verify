'use client';

import { ReportsView } from '@/components/reports/reports-view';

export default function AdminReportsPage() {
  return (
    <ReportsView
      apiBase="/api/admin/reports"
      title="Platform analytics & reports"
      description="Platform-wide verified payment volume, vendor comparison, and verification performance"
      primaryTotalLabel="Verified platform volume"
      comparisonTitle="Verified volume by vendor"
      detailLinkPrefix="/admin/orders"
    />
  );
}
