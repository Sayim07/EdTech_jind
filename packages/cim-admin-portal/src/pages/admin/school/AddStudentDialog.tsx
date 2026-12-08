import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, cn } from 'cim-atoms';
import { collection, db, getDocs, rpc } from 'cim-cloud';
import { Field, NativeSelect, inr } from '@/components/ui/kit';
import { panelPath } from '@/lib/panel';

interface Product {
  kind: 'course' | 'series' | 'bundle';
  refId: string;
  title: string;
  price: number;
}

interface Result {
  created: boolean;
  invoiceNo: string | null;
  orderId: string | null;
  passwordLink: string | null;
}

export async function listProducts(): Promise<Product[]> {
  const sets = [['courses', 'course'], ['testSeries', 'series'], ['bundles', 'bundle']] as const;
  const found = await Promise.all(
    sets.map(async ([name, kind]) => (await getDocs(collection(db, name))).docs.map((d) => ({ kind, refId: d.id, title: d.data().title, price: d.data().price || 0 }))),
  );
  return found.flat();
}

export function CopyLink({ link }: { link: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/50 p-3 text-sm">
      <p className="font-medium">Password link (valid 7 days)</p>
      <p className="mt-1 break-all text-xs text-muted-foreground">{link}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-2 h-9"
        onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Link copied'), () => toast.error('Select the link and copy it'))}
      >
        <Copy /> Copy link
      </Button>
    </div>
  );
}

/** Add a student at the desk: no billing for offline classes, or an invoice you write yourself. */
export default function AddStudentDialog({ existing, onClose }: { existing?: { name?: string; email?: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(existing?.name ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [billing, setBilling] = useState<'' | 'none' | 'manual'>('');
  const [amount, setAmount] = useState<string | null>(null);
  const [method, setMethod] = useState('cash');
  const [paid, setPaid] = useState(true);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  const products = useQuery({ queryKey: ['products'], queryFn: listProducts });
  const items = (products.data ?? []).filter((p) => picked.has(`${p.kind}:${p.refId}`));
  const listPrice = items.reduce((s, i) => s + i.price, 0);
  const total = amount ?? String(listPrice || '');

  const save = useMutation({
    mutationFn: () => {
      if (!billing) throw new Error('Choose whether this student is billed.');
      return rpc<Result>('addStudent', { name, email, phone, billing, amount: Number(total), method, paid, invoiceNo, note, items: items.map(({ kind, refId }) => ({ kind, refId })) });
    },
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not add the student'),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? 'Enrol or bill this student' : 'Add a student'}</DialogTitle>
          <DialogDescription>For classroom students or payments taken in person. Students can still buy online themselves.</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <p className="font-semibold">{result.created ? 'Student added.' : 'Student updated.'}</p>
            <p className="text-sm text-muted-foreground">{result.invoiceNo ? `Invoice ${result.invoiceNo} created.` : 'No bill and no invoice were made.'}</p>
            {result.orderId && (
              <a className="text-sm font-semibold text-primary hover:underline" href={panelPath(`/invoices/${result.orderId}`)}>
                Open the invoice
              </a>
            )}
            {result.passwordLink && <CopyLink link={result.passwordLink} />}
            <Button onClick={onClose}>Done</Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" htmlFor="as-name"><Input id="as-name" className="h-11" required={!existing} disabled={!!existing} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Email" htmlFor="as-email"><Input id="as-email" type="email" className="h-11" required disabled={!!existing} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            </div>
            {!existing && <Field label="Phone (optional)" htmlFor="as-phone"><Input id="as-phone" inputMode="tel" className="h-11" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>}

            <fieldset>
              <legend className="mb-1 text-sm font-medium">Give access to</legend>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                {!products.data?.length && <p className="text-sm text-muted-foreground">No courses or test series yet.</p>}
                {products.data?.map((p) => {
                  const id = `${p.kind}:${p.refId}`;
                  return (
                    <label key={id} className="flex items-center gap-3 text-sm">
                      <Checkbox
                        checked={picked.has(id)}
                        onCheckedChange={(on) => setPicked((old) => { const next = new Set(old); if (on) next.add(id); else next.delete(id); return next; })}
                      />
                      <span className="flex-1">{p.title} <span className="text-xs capitalize text-muted-foreground">({p.kind === 'series' ? 'test series' : p.kind})</span></span>
                      <span className="text-muted-foreground">{p.price ? inr(p.price) : 'Free'}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1 text-sm font-medium">Is billing required?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([['none', 'No billing', 'Classroom student. No order, no invoice.'], ['manual', 'Manual payment', 'You write the amount; an invoice is made.']] as const).map(([value, label, text]) => (
                  <button key={value} type="button" aria-pressed={billing === value} onClick={() => setBilling(value)} className={cn('rounded-lg border p-3 text-left', billing === value ? 'border-primary bg-secondary' : 'border-border')}>
                    <span className="block text-sm font-bold">{label}</span>
                    <span className="block text-xs text-muted-foreground">{text}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {billing === 'manual' && (
              <div className="space-y-3 rounded-lg border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Amount ₹" htmlFor="as-amount"><Input id="as-amount" type="number" min={1} className="h-11" required value={total} onChange={(e) => setAmount(e.target.value)} /></Field>
                  <Field label="Paid by" htmlFor="as-method">
                    <NativeSelect id="as-method" value={method} onChange={(e) => setMethod(e.target.value)}>
                      {['cash', 'upi', 'bank', 'cheque', 'card', 'other'].map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
                    </NativeSelect>
                  </Field>
                </div>
                <Field label="Invoice number" htmlFor="as-inv" hint="Leave empty to number it automatically."><Input id="as-inv" className="h-11" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} /></Field>
                <Field label="Note" htmlFor="as-note" hint="Shown on the invoice. Needed if nothing is selected above."><Input id="as-note" className="h-11" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                <label className="flex items-center gap-3 text-sm"><Checkbox checked={paid} onCheckedChange={(v) => setPaid(v === true)} /> Money received</label>
              </div>
            )}

            <Button type="submit" className="h-11 w-full" loading={save.isPending} disabled={!billing}>
              {existing ? 'Save' : 'Add student'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
