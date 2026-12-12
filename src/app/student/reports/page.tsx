'use client';

import { ReportsView } from '@/components/reports/reports-view';

export default function StudentReportsPage() {
  return (
    <ReportsView
      apiBase="/api/student/reports"
      title="My payment reports"
      description="Verified personal spending analytics derived from completed campus payments"
      primaryTotalLabel="Verified spending"
      comparisonTitle="Spending by vendor"
      detailLinkPrefix="/student/payments"
    />
  );
}
