'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Maximize2, PlusCircle, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface QrOrderItem {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
  expiresAt: string;
  metadata?: { qrDataUrl?: string };
  paymentRequests: Array<{ token: string; paymentUrl: string }>;
}

export default function VendorQrPage() {
  const [orders, setOrders] = useState<QrOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<QrOrderItem | null>(null);

  useEffect(() => {
    fetch('/api/vendor/dashboard')
      .then((r) => r.json())
      .then((d) => {
        const list = ((d.orders || []) as QrOrderItem[]).filter((o) => Boolean(o.metadata?.qrDataUrl));
        setOrders(list);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="QR management"
        description="Dynamic checkout QR codes contain safe payment request URLs—never tokens or secrets"
        actions={
          <Link
            href="/vendor/orders/create"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
          >
            <PlusCircle className="h-4 w-4" />
            New QR order
          </Link>
        }
      />

      {orders.length === 0 ? (
        <EmptyState
          icon={<QrCode className="h-6 w-6" />}
          title="No QR codes generated yet"
          description="Create a payment order to generate a scannable QR code."
          action={
            <Link
              href="/vendor/orders/create"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
            >
              Create order
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => (
            <Card key={o.id}>
              <CardContent className="flex flex-col items-center space-y-4 text-center">
                <div className="flex w-full items-center justify-between gap-2">
                  <StatusBadge status={o.status} />
                  <ExpiryCountdown
                    expiresAt={o.expiresAt}
                    isTerminal={o.status === 'PAID' || o.status === 'EXPIRED'}
                  />
                </div>
                {o.metadata?.qrDataUrl && (
                  <img
                    src={o.metadata.qrDataUrl}
                    alt={`QR for ${o.orderReference}`}
                    className="h-44 w-44 rounded-2xl border border-[var(--border-subtle)] bg-white p-2.5"
                  />
                )}
                <div>
                  <p className="font-mono text-xs font-bold text-[var(--text-muted)]">
                    {o.orderReference}
                  </p>
                  <p className="mt-0.5 text-sm font-bold">{o.title}</p>
                  <p className="mt-1 font-mono text-xl font-bold">
                    {formatMinorString(o.displayAmountMinor, o.displayCurrency, o.displayScale)}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="xs" variant="outline" onClick={() => setPreview(o)}>
                    <Maximize2 className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  {o.metadata?.qrDataUrl && (
                    <a
                      href={o.metadata.qrDataUrl}
                      download={`${o.orderReference}-qr.png`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  )}
                  {o.paymentRequests[0] && (
                    <CopyButton
                      value={
                        typeof window !== 'undefined'
                          ? `${window.location.origin}/pay/${o.paymentRequests[0].token}`
                          : o.paymentRequests[0].paymentUrl
                      }
                      label="Copy URL"
                      toastMessage="Payment URL copied."
                      className="min-h-9 px-3"
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title || 'QR Preview'}
        subtitle={preview?.orderReference}
        maxWidthClass="max-w-md"
      >
        {preview?.metadata?.qrDataUrl && (
          <div className="flex flex-col items-center space-y-4 text-center">
            <img
              src={preview.metadata.qrDataUrl}
              alt={preview.orderReference}
              className="h-64 w-64 rounded-2xl border border-[var(--border-subtle)] bg-white p-3"
            />
            <p className="font-mono text-3xl font-bold">
              {formatMinorString(preview.displayAmountMinor, preview.displayCurrency, preview.displayScale)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
