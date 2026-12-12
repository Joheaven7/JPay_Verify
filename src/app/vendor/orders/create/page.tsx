'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Delete, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { formatMinorString } from '@/lib/utils';

interface ProductItem {
  id: string;
  name: string;
  description: string | null;
  priceMinor: string;
}

interface CreatedOrderResult {
  order: {
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
  };
  paymentRequest: {
    token: string;
    paymentUrl: string;
  };
  qrDataUrl: string;
}

export default function VendorCreateOrderPage() {
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [title, setTitle] = useState('Campus Order');
  const [description, setDescription] = useState('');
  const [amountDecimal, setAmountDecimal] = useState('95.00');
  const [expiryMinutes, setExpiryMinutes] = useState('15');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedOrderResult | null>(null);

  useEffect(() => {
    fetch('/api/vendor/dashboard')
      .then((r) => r.json())
      .then((d) => {
        if (d.vendor?.products) setProducts(d.vendor.products);
      })
      .finally(() => setLoading(false));
  }, []);

  function pressKeypad(key: string) {
    if (key === 'BACK') {
      setAmountDecimal((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '.') {
      setAmountDecimal((prev) => (prev.includes('.') ? prev : `${prev}.`));
      return;
    }
    setAmountDecimal((prev) => {
      if (prev === '0' || prev === '0.00') return key;
      const [, dec] = prev.split('.');
      if (dec && dec.length >= 2) return prev;
      return `${prev}${key}`;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `create_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({
          title: title.trim() || 'Campus Order',
          description,
          amountDecimal,
          displayCurrency: 'ETB',
          expiryMinutes: Number(expiryMinutes) || 15,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: json.error || 'Could not create order.',
          actionHint: 'Verify your vendor approval status and amount format.',
        });
        return;
      }
      setCreated(json);
      pushToast({
        tone: 'success',
        title: `Order ${json.order.orderReference} created.`,
        actionHint: 'Show the QR code to the customer.',
      });
    } finally {
      setCreating(false);
    }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create order"
        description="Creates an Open Payments Incoming Payment on your wallet and generates a checkout QR"
        actions={
          <Link
            href="/vendor/orders"
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-bold hover:bg-[var(--bg-subtle)]"
          >
            View all orders
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Order details</CardTitle>
            <CardDescription>Server associates the order strictly with your authenticated vendor</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {products.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">Quick-add items</p>
                <div className="flex flex-wrap gap-2">
                  {products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setTitle(p.name);
                        setDescription(p.description || '');
                        setAmountDecimal((Number(p.priceMinor) / 100).toFixed(2));
                      }}
                      className="min-h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold hover:border-[var(--verified)] cursor-pointer"
                    >
                      {p.name} · {(Number(p.priceMinor) / 100).toFixed(2)} ETB
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="co-amount" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Amount (ETB)
                </label>
                <input
                  id="co-amount"
                  required
                  inputMode="decimal"
                  value={amountDecimal}
                  onChange={(e) => setAmountDecimal(e.target.value)}
                  className="min-h-16 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-right font-mono text-3xl font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => pressKeypad(k)}
                    className="flex min-h-11 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono text-base font-bold hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    {k === 'BACK' ? <Delete className="h-4 w-4" /> : k}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="co-title" className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Order description
                </label>
                <input
                  id="co-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="co-notes" className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Notes (optional)
                  </label>
                  <input
                    id="co-notes"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Counter pickup"
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-exp" className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Expiry (minutes)
                  </label>
                  <input
                    id="co-exp"
                    type="number"
                    min={1}
                    max={1440}
                    value={expiryMinutes}
                    onChange={(e) => setExpiryMinutes(e.target.value)}
                    className="min-h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-sm"
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={creating}>
                <QrCode className="h-4 w-4" />
                {creating ? 'Creating order…' : 'Create order and show QR'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Generated QR &amp; payment request</CardTitle>
            <CardDescription>Share this QR or link with the customer at the counter</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center space-y-4 text-center">
            {created ? (
              <>
                <StatusBadge status={created.order.status} />
                <img
                  src={created.qrDataUrl}
                  alt={`QR for ${created.order.orderReference}`}
                  className="h-60 w-60 rounded-2xl border border-[var(--border-subtle)] bg-white p-3"
                />
                <div>
                  <p className="font-mono text-sm font-bold">{created.order.orderReference}</p>
                  <p className="mt-1 font-mono text-2xl font-bold">
                    {formatMinorString(
                      created.order.displayAmountMinor,
                      created.order.displayCurrency,
                      created.order.displayScale
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <CopyButton
                    value={
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/pay/${created.paymentRequest.token}`
                        : created.paymentRequest.paymentUrl
                    }
                    label="Copy checkout link"
                    toastMessage="Checkout link copied."
                  />
                  <Link
                    href={`/vendor/orders/${created.order.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--verified)] px-5 text-xs font-bold text-white"
                  >
                    Open order details
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </>
            ) : (
              <div className="py-12 text-xs text-[var(--text-muted)]">
                Fill in the amount and description on the left, then tap{' '}
                <strong>Create order and show QR</strong>.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
