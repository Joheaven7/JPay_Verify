'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { buildReceiptPdfBlob } from '@/lib/receipt-pdf';
import { formatMinorString } from '@/lib/utils';

interface ReceiptOrderItem {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paymentMode: string;
  paidAt: string | null;
  createdAt: string;
  vendor: { businessName: string; campusLocation: string };
  incomingPayments: Array<{ openPaymentsResourceId: string }>;
}

export default function StudentReceiptsPage() {
  const [receipts, setReceipts] = useState<ReceiptOrderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then((r) => r.json())
      .then((d) => {
        const all = (d.orders || []) as ReceiptOrderItem[];
        setReceipts(all.filter((o) => o.status === 'PAID'));
      })
      .finally(() => setLoading(false));
  }, []);

  function downloadPdf(r: ReceiptOrderItem) {
    const paidDate = r.paidAt ? new Date(r.paidAt) : new Date(r.createdAt);
    const hhmm = paidDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const blob = buildReceiptPdfBlob({
      orderReference: r.orderReference,
      title: r.title,
      vendorName: r.vendor.businessName,
      vendorLocation: r.vendor.campusLocation,
      displayAmount: formatMinorString(r.displayAmountMinor, r.displayCurrency, r.displayScale),
      settlementAmount: formatMinorString(
        r.settlementAmountMinor,
        r.settlementAssetCode,
        r.settlementAssetScale
      ),
      verifiedTimeLine: `Verified at ${hhmm}, vendor wallet confirmed`,
      paidAtFull: paidDate.toLocaleString(),
      vendorWalletAddress: 'See verified receipt page',
      incomingPaymentId: r.incomingPayments[0]?.openPaymentsResourceId || 'Verified',
      paymentMode: r.paymentMode || 'SIMULATION',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.orderReference}-receipt.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts"
        description="Verified payment receipts issued only after independent vendor confirmation"
      />

      {receipts.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No verified receipts yet"
          description="Receipts appear here once a payment is confirmed by the vendor wallet."
          action={
            <Link
              href="/student/vendors"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              Discover vendors
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {receipts.map((r) => (
            <Card key={r.id}>
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-[var(--text-muted)]">
                      {r.orderReference}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold">{r.title}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {r.vendor.businessName} · {r.vendor.campusLocation}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="flex items-baseline justify-between border-y border-[var(--border-subtle)] py-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    {r.paidAt ? new Date(r.paidAt).toLocaleString() : 'Confirmed'}
                  </span>
                  <span className="font-mono text-xl font-bold text-[var(--verified-text)]">
                    {formatMinorString(r.displayAmountMinor, r.displayCurrency, r.displayScale)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/receipt/${r.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-4 text-xs font-bold text-white"
                  >
                    <Receipt className="h-4 w-4" />
                    Open Receipt
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => downloadPdf(r)}>
                    <Download className="h-4 w-4" />
                    Download PDF
                  </Button>
                  <CopyButton
                    value={r.orderReference}
                    label="Copy ref"
                    toastMessage="Reference copied."
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
