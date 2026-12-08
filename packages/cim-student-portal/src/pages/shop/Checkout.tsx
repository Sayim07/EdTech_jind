import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { Button, CimLoader, Input } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { PolicyConsent } from '@/components/PolicyConsent';
import { getCourse } from '@/lib/courses';
import { confirmTestPayment, createOrder, getBundle, getSeries, previewPrice, verifyRazorpayPayment, type OrderStart } from '@/lib/shop';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const KIND_LABEL = { course: 'Course', module: 'Course module', series: 'Test', bundle: 'Bundle', fee: 'Fee' } as const;
type Kind = keyof typeof KIND_LABEL;

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window.'));
    document.head.appendChild(s);
  });
}

const messageOf = (e: unknown) =>
  e instanceof Error ? e.message.replace(/^[A-Za-z/-]+: /, '') : 'Something went wrong. Please try again.';

export default function Checkout() {
  const { kind, id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user)!;

  const product = useQuery({
    queryKey: ['product', kind, id],
    enabled: !!kind && !!id,
    queryFn: async () => {
      // A fee or a single module is priced by the server; the others are read from the catalogue
      if (kind === 'fee' || kind === 'module') {
        const fee = await previewPrice(kind, id!);
        return { title: fee.title, price: fee.subtotal, status: 'published' };
      }
      if (kind === 'course') return getCourse(id!);
      if (kind === 'series') return getSeries(id!);
      return getBundle(id!);
    },
  });

  // What this student already paid for modules of this course, when the course takes it off
  const upgrade = useQuery({ queryKey: ['upgrade', id], enabled: kind === 'course' && !!id, queryFn: () => previewPrice('course', id!) });
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<{ discount: number; amount: number; couponCode?: string | null } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checking, setChecking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [testOrder, setTestOrder] = useState<OrderStart | null>(null);
  const [error, setError] = useState('');
  const [now] = useState(() => Date.now());

  if (!kind || !(kind in KIND_LABEL) || !id) return <Navigate to="/explore" replace />;
  if (product.isLoading) return <CimLoader fullPage />;

  const p = product.data as { title: string; price: number; status: string; earlyPrice?: number | null; earlyUntil?: number | null } | null | undefined;
  if (!p || p.status !== 'published') {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">This item is not available</h1>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/explore">Browse everything</Link>
        </Button>
      </div>
    );
  }

  const early = p.earlyPrice != null && (p.earlyUntil ?? 0) > now;
  const subtotal = early ? p.earlyPrice! : p.price;
  const discount = applied?.discount ?? 0;
  const credit = upgrade.data?.credit ?? 0;
  const total = subtotal - credit - discount;

  const done = () => {
    qc.invalidateQueries();
    toast.success(kind === 'fee' ? 'Payment received.' : 'Payment received. It is in your library.');
    navigate(kind === 'fee' ? '/student/progress' : '/student/library', { replace: true });
  };

  const applyCoupon = async () => {
    setCouponError('');
    if (!code.trim()) return;
    setChecking(true);
    try {
      const r = await previewPrice(kind, id, code.trim());
      setApplied({ discount: r.discount, amount: r.amount, couponCode: r.couponCode });
    } catch (e) {
      setApplied(null);
      setCouponError(messageOf(e));
    } finally {
      setChecking(false);
    }
  };

  const pay = async () => {
    setError('');
    setPaying(true);
    try {
      const order = await createOrder(kind, id, applied?.couponCode ?? undefined);

      if (order.status === 'paid') return done();

      if (order.gateway === 'test') {
        setTestOrder(order);
        return;
      }

      // Razorpay
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: order.keyId,
        amount: order.amount * 100,
        currency: 'INR',
        name: 'Central Institute of Management',
        description: p.title,
        order_id: order.razorpayOrderId,
        prefill: { name: user.name, email: user.email },
        theme: { color: '#302080' },
        handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            await verifyRazorpayPayment({ orderId: order.orderId, ...resp });
            done();
          } catch (e) {
            setError(messageOf(e));
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rz.open();
      return;
    } catch (e) {
      setError(messageOf(e));
    }
    setPaying(false);
  };

  const confirmTest = async () => {
    if (!testOrder) return;
    setPaying(true);
    try {
      await confirmTestPayment(testOrder.orderId);
      done();
    } catch (e) {
      setError(messageOf(e));
      setPaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Checkout</h1>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_20rem]">
        <section className="space-y-5">
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-gold-foreground dark:text-gold">{KIND_LABEL[kind as Kind]}</p>
            <p className="mt-1 text-lg font-bold">{p.title}</p>
            <p className="mt-2 text-sm text-muted-foreground">Paying as {user.email}</p>
          </div>

          <div className={kind === 'fee' ? 'hidden' : 'rounded-lg border border-border bg-card p-5'}>
            <label htmlFor="coupon" className="flex items-center gap-2 text-sm font-semibold">
              <Tag className="h-4 w-4 text-primary" /> Have a coupon or a friend’s code?
            </label>
            <div className="mt-3 flex gap-2">
              <Input id="coupon" className="h-11 uppercase" placeholder="Enter code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyCoupon()} />
              <Button variant="outline" className="h-11 px-5" loading={checking} onClick={applyCoupon}>
                Apply
              </Button>
            </div>
            {couponError && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {couponError}
              </p>
            )}
            {applied && !couponError && (
              <p role="status" className="mt-2 flex items-center gap-1.5 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" /> {applied.couponCode} applied. You save {inr(applied.discount)}.
              </p>
            )}
          </div>

          {testOrder && (
            <div className="rounded-lg border border-gold/60 bg-gold/10 p-5">
              <p className="font-semibold">Local test payment</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This only appears on a developer’s computer. No real money moves. On the live site this step is Razorpay.
              </p>
              <Button className="mt-4 h-11 px-6 font-semibold" loading={paying} onClick={confirmTest}>
                Confirm test payment of {inr(testOrder.amount)}
              </Button>
            </div>
          )}
        </section>

        <aside className="h-fit rounded-lg border border-border bg-card p-5">
          <h2 className="font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Price</dt>
              <dd>{inr(subtotal)}</dd>
            </div>
            {early && <p className="text-xs text-success">Early-bird price until {new Date(p.earlyUntil!).toLocaleDateString('en-IN')}</p>}
            {credit > 0 && (
              <div className="flex justify-between text-success">
                <dt>Already paid for modules</dt>
                <dd>−{inr(credit)}</dd>
              </div>
            )}
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd>−{inr(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd>{total === 0 ? 'Free' : inr(total)}</dd>
            </div>
          </dl>

          {error && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {error}
            </p>
          )}

          {!testOrder && (
            <Button className="mt-5 h-12 w-full text-base font-semibold" loading={paying || upgrade.isLoading} onClick={pay}>
              {total === 0 ? 'Get it now' : `Pay ${inr(total)}`}
            </Button>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4" /> Payments are confirmed on our server before access is given.
          </p>
          <PolicyConsent action={total === 0 ? 'getting this' : 'paying'} refunds />
        </aside>
      </div>
    </div>
  );
}
