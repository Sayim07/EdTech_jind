import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { rpc } from 'cim-cloud';
import { panelPath } from '@/lib/panel';
import { Download, IndianRupee, ReceiptIndianRupee } from 'lucide-react';
import { Badge, Button, Skeleton, cn } from 'cim-atoms';
import type { Order } from 'cim-atoms';
import { listOrders } from '@/lib/sales';
import { EmptyState, PageHeader, formatDate, inr } from '@/components/ui/kit';

type Filter = 'all' | 'paid' | 'created' | 'failed' | 'refunded';

const STATUS_VARIANT = { paid: 'success', created: 'warning', failed: 'destructive', refunded: 'secondary' } as const;
const GATEWAY_LABEL = { razorpay: 'Razorpay', test: 'Test payment', free: 'Free / coupon', manual: 'Manual payment' } as const;

function csv(orders: Order[]): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Order', 'Date', 'Student', 'Email', 'Items', 'Subtotal', 'Discount', 'Amount', 'Coupon', 'Status', 'Gateway', 'Method', 'Invoice'],
    ...orders.map((o) => [
      o.id,
      new Date(o.createdAt).toISOString(),
      o.userName,
      o.userEmail,
      o.items.map((i) => i.title).join(' + '),
      o.subtotal,
      o.discount,
      o.amount,
      o.couponCode,
      o.status,
      o.gateway,
      o.method,
      o.invoiceNo,
    ]),
  ];
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

/** Orders and revenue. */
export default function Payments() {
  const { data = [], isLoading, isError } = useQuery({ queryKey: ['admin', 'orders'], queryFn: listOrders });
  const [filter, setFilter] = useState<Filter>('all');
  const [now] = useState(() => Date.now());
  const qc = useQueryClient();

  const act = async (name: string, data: Record<string, unknown>, done: string) => {
    try {
      await rpc(name, data);
      toast.success(done);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work');
    }
  };

  const refund = (o: Order) => {
    const how = o.gateway === 'razorpay' ? 'The money is sent back through Razorpay.' : 'This only records it; give the money back yourself.';
    const reason = window.prompt(`Refund Rs ${o.amount} to ${o.userName || o.userEmail}? ${how} Access from this order is removed. Reason:`);
    if (reason !== null) void act('refundOrder', { orderId: o.id, reason }, 'Refund recorded');
  };

  const stats = useMemo(() => {
    const paid = data.filter((o) => o.status === 'paid');
    const day = 86_400_000;
    const real = paid.filter((o) => o.gateway === 'razorpay' || o.gateway === 'manual');
    return {
      revenue: real.reduce((s, o) => s + o.amount, 0),
      last30: real.filter((o) => o.createdAt > now - 30 * day).reduce((s, o) => s + o.amount, 0),
      paidCount: paid.length,
      discount: paid.reduce((s, o) => s + o.discount, 0),
      testOnly: paid.some((o) => o.gateway === 'test'),
    };
  }, [data, now]);

  const rows = data.filter((o) => filter === 'all' || o.status === filter);

  const download = () => {
    const blob = new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'paid', label: 'Paid' },
    { id: 'created', label: 'Pending' },
    { id: 'failed', label: 'Failed' },
    { id: 'refunded', label: 'Refunded' },
  ];

  return (
    <div>
      <PageHeader
        title="Orders and revenue"
        subtitle="Everything students have bought or joined."
        actions={
          <Button variant="outline" className="h-11" disabled={rows.length === 0} onClick={download}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-primary p-5 text-primary-foreground">
          <IndianRupee className="mb-3 h-5 w-5 opacity-80" />
          <p className="text-3xl font-extrabold">{inr(stats.revenue)}</p>
          <p className="mt-1 text-sm">Revenue collected</p>
          <p className="text-xs opacity-80">{inr(stats.last30)} in the last 30 days</p>
        </div>
        <div className="rounded-2xl bg-gold/20 p-5">
          <ReceiptIndianRupee className="mb-3 h-5 w-5" />
          <p className="text-3xl font-extrabold">{stats.paidCount}</p>
          <p className="mt-1 text-sm">Completed orders</p>
          <p className="text-xs text-muted-foreground">including free joins</p>
        </div>
        <div className="rounded-2xl bg-success/15 p-5">
          <p className="mb-3 text-lg font-bold">%</p>
          <p className="text-3xl font-extrabold">{inr(stats.discount)}</p>
          <p className="mt-1 text-sm">Given as discounts</p>
        </div>
      </div>

      {stats.testOnly && (
        <p className="mb-4 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          Some orders here were made with the local <strong>test payment</strong>. They are not counted in revenue.
        </p>
      )}

      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter orders">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={cn(
              'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
              filter === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && <Skeleton className="h-48 w-full" />}
      {isError && <p role="alert" className="text-sm text-destructive">Could not load orders.</p>}
      {!isLoading && rows.length === 0 && (
        <EmptyState icon={<ReceiptIndianRupee className="h-10 w-10" />} title="No orders yet" text="Orders appear here as students join or buy." />
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{o.items.map((i) => i.title).join(' + ')}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {o.userName || o.userEmail} · {formatDate(o.createdAt)} · {GATEWAY_LABEL[o.gateway]}
                  {o.method ? ` (${o.method})` : ''}
                  {o.couponCode ? ` · coupon ${o.couponCode}` : ''}
                </p>
              </div>
              <p className="font-bold tabular-nums">{o.amount > 0 ? inr(o.amount) : 'Free'}</p>
              <Badge variant={STATUS_VARIANT[o.status]}>{o.status === 'created' ? 'Pending' : o.status}</Badge>
              <div className="flex gap-2">
                {o.amount > 0 && (o.status !== 'created' || o.gateway === 'manual') && o.status !== 'failed' && (
                  <Button asChild variant="outline" size="sm" className="h-9">
                    <Link to={panelPath(`/invoices/${o.id}`)}>Invoice</Link>
                  </Button>
                )}
                {o.gateway === 'manual' && o.status === 'created' && (
                  <Button size="sm" className="h-9" onClick={() => act('markPaid', { orderId: o.id }, 'Marked as paid')}>
                    Mark paid
                  </Button>
                )}
                {o.status === 'paid' && o.amount > 0 && (
                  <Button variant="ghost" size="sm" className="h-9" onClick={() => refund(o)}>
                    Refund
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
