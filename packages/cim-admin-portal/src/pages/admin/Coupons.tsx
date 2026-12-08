import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
  Switch,
} from 'cim-atoms';
import type { Coupon } from 'cim-atoms';
import { deleteCoupon, listCoupons, saveCoupon } from '@/lib/sales';
import { EmptyState, Field, NativeSelect, PageHeader, formatDate } from '@/components/ui/kit';

interface Draft {
  code: string;
  type: 'percent' | 'fixed';
  value: string;
  maxUses: string;
  expires: string;
  note: string;
}

const EMPTY: Draft = { code: '', type: 'percent', value: '', maxUses: '', expires: '', note: '' };

export default function Coupons() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: listCoupons });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] });

  const create = useMutation({
    mutationFn: async (d: Draft) => {
      await saveCoupon({
        id: d.code.trim().toUpperCase(),
        type: d.type,
        value: Number(d.value),
        active: true,
        maxUses: Number(d.maxUses) > 0 ? Number(d.maxUses) : undefined,
        expiresAt: d.expires ? new Date(`${d.expires}T23:59:59`).getTime() : null,
        note: d.note.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success('Coupon created');
      setDraft(null);
      refresh();
    },
    onError: () => toast.error('Could not create the coupon'),
  });

  const toggle = useMutation({
    mutationFn: (c: Coupon) => saveCoupon({ ...c, active: !c.active }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => deleteCoupon(id), onSuccess: refresh });

  const submit = () => {
    if (!draft) return;
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(draft.code.trim())) return setError('Code: 3 to 20 letters, numbers, - or _.');
    const v = Number(draft.value);
    if (!(v > 0)) return setError('Enter a discount greater than 0.');
    if (draft.type === 'percent' && v > 100) return setError('A percentage cannot be more than 100.');
    if (data.some((c) => c.id === draft.code.trim().toUpperCase())) return setError('That code already exists.');
    setError('');
    create.mutate(draft);
  };

  return (
    <div>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes students enter at checkout."
        actions={
          <Button className="h-11 rounded-full px-5 font-semibold" onClick={() => { setError(''); setDraft(EMPTY); }}>
            <Plus /> New coupon
          </Button>
        }
      />

      {isLoading && <Skeleton className="h-40 w-full" />}
      {!isLoading && data.length === 0 && (
        <EmptyState icon={<Tag className="h-10 w-10" />} title="No coupons yet" text="Create a code such as WELCOME10 to offer a discount." />
      )}

      {data.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="rounded-md bg-secondary px-3 py-1.5 font-mono text-sm font-bold text-primary">{c.id}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`}</p>
                <p className="text-xs text-muted-foreground">
                  Used {c.used ?? 0}
                  {c.maxUses ? ` of ${c.maxUses}` : ''}
                  {c.expiresAt ? ` · expires ${formatDate(c.expiresAt)}` : ''}
                  {c.note ? ` · ${c.note}` : ''}
                </p>
              </div>
              <Badge variant={c.active ? 'success' : 'secondary'}>{c.active ? 'Active' : 'Off'}</Badge>
              <Switch checked={c.active} onCheckedChange={() => toggle.mutate(c)} aria-label={`Toggle ${c.id}`} />
              <Button variant="ghost" className="size-9 p-0 text-destructive" aria-label={`Delete ${c.id}`} onClick={() => remove.mutate(c.id)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New coupon</DialogTitle>
            <DialogDescription>The discount applies to a whole order and is checked on the server.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-4">
              <Field label="Code" htmlFor="c-code">
                <Input id="c-code" className="h-11 uppercase" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Type" htmlFor="c-type">
                  <NativeSelect id="c-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Draft['type'] })}>
                    <option value="percent">Percent</option>
                    <option value="fixed">Fixed ₹</option>
                  </NativeSelect>
                </Field>
                <Field label="Value" htmlFor="c-val">
                  <Input id="c-val" type="number" min={1} className="h-11" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Max uses" htmlFor="c-max" hint="Empty = unlimited">
                  <Input id="c-max" type="number" min={1} className="h-11" value={draft.maxUses} onChange={(e) => setDraft({ ...draft, maxUses: e.target.value })} />
                </Field>
                <Field label="Expires" htmlFor="c-exp" hint="Empty = never">
                  <Input id="c-exp" type="date" className="h-11" value={draft.expires} onChange={(e) => setDraft({ ...draft, expires: e.target.value })} />
                </Field>
              </div>
              <Field label="Note" htmlFor="c-note" hint="For your own reference">
                <Input id="c-note" className="h-11" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
              </Field>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button loading={create.isPending} onClick={submit}>
              Create coupon
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
