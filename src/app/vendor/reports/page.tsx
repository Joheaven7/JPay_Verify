'use client';

import { ReportsView } from '@/components/reports/reports-view';

export default function VendorReportsPage() {
  return (
    <ReportsView
      apiBase="/api/vendor/reports"
      title="Business & payment reports"
      description="Confirmed revenue computed strictly from independently verified incoming payments"
      primaryTotalLabel="Verified revenue"
      comparisonTitle="Verified revenue by provider"
      detailLinkPrefix="/vendor/orders"
    />
  );
}
