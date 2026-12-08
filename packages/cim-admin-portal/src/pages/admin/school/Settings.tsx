import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button, Input, Skeleton, Textarea } from 'cim-atoms';
import { db, doc, getDoc, rpc, setDoc } from 'cim-cloud';
import { Card, Field, PageHeader, inr } from '@/components/ui/kit';
import Connections from './Connections';

interface Site {
  legalName?: string;
  address?: string;
  gstin?: string;
  gstRate?: number;
  referralPercent?: number;
  maxDevices?: number;
}

const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function SiteForm({ saved }: { saved: Site }) {
  const qc = useQueryClient();
  const [v, setV] = useState<Site>({ legalName: 'Central Institute of Management', gstRate: 18, referralPercent: 0, maxDevices: 2, ...saved });
  const save = useMutation({
    mutationFn: () =>
      setDoc(doc(db, 'settings', 'site'), {
        ...v,
        gstin: (v.gstin ?? '').trim().toUpperCase(),
        gstRate: Math.max(0, Math.min(40, Number(v.gstRate) || 0)),
        referralPercent: Math.max(0, Math.min(90, Number(v.referralPercent) || 0)),
        maxDevices: Math.max(1, Math.min(10, Number(v.maxDevices) || 2)),
      }),
    onSuccess: () => {
      toast.success('Settings saved');
      void qc.invalidateQueries({ queryKey: ['site-settings'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });
  const text = (key: keyof Site, label: string, type = 'text', hint?: string) => (
    <Field label={label} htmlFor={`s-${key}`} hint={hint}>
      <Input id={`s-${key}`} type={type} className="h-11" value={v[key] ?? ''} onChange={(e) => setV((all) => ({ ...all, [key]: e.target.value }))} />
    </Field>
  );

  return (
    <Card className="space-y-4">
      <h3 className="text-lg font-bold">Invoices, referrals and devices</h3>
      {text('legalName', 'Name on invoices')}
      <Field label="Address on invoices" htmlFor="s-address">
        <Textarea id="s-address" rows={3} value={v.address ?? ''} onChange={(e) => setV((all) => ({ ...all, address: e.target.value }))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {text('gstin', 'GSTIN', 'text', 'Leave empty if not registered: invoices become plain receipts.')}
        {text('gstRate', 'GST %', 'number', 'Prices include tax.')}
        {text('referralPercent', 'Referral discount %', 'number', 'Off a friend’s first purchase. 0 turns referrals off.')}
        {text('maxDevices', 'Devices per student', 'number', 'Signing in on one more signs out the oldest.')}
      </div>
      <Button className="h-11" onClick={() => save.mutate()} loading={save.isPending}>Save settings</Button>
    </Card>
  );
}

/** Business settings, the record of staff actions and referrals. Admins only. */
export default function Settings() {
  const site = useQuery({ queryKey: ['site-settings'], queryFn: async () => ((await getDoc(doc(db, 'settings', 'site'))).data() ?? {}) as Site });
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => rpc<{ rows: { at: number; name: string; action: string; target: string }[] }>('auditLog') });
  const refs = useQuery({ queryKey: ['referrals'], queryFn: () => rpc<{ rows: { id: string; userName?: string; referrerId: string; amount: number; createdAt: number }[] }>('referrals') });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Only admins can see this page." />
      <Connections />
      {site.data ? <SiteForm saved={site.data} /> : <Skeleton className="h-64 w-full" />}

      <Card>
        <h3 className="mb-3 text-lg font-bold">Record of staff actions</h3>
        <ul className="max-h-96 divide-y divide-border overflow-y-auto text-sm">
          {audit.data?.rows.map((r, i) => (
            <li key={`${r.at}-${i}`} className="py-2">
              <span className="font-medium">{r.name}</span> · {r.action} · <span className="break-all text-muted-foreground">{r.target}</span>
              <span className="block text-xs text-muted-foreground">{when(r.at)}</span>
            </li>
          ))}
          {audit.data?.rows.length === 0 && <li className="py-2 text-muted-foreground">Nothing recorded yet.</li>}
        </ul>
      </Card>

      <Card>
        <h3 className="mb-3 text-lg font-bold">Referrals</h3>
        <ul className="max-h-72 divide-y divide-border overflow-y-auto text-sm">
          {refs.data?.rows.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 py-2">
              <span>{r.userName} joined with a code <span className="text-xs text-muted-foreground">({when(r.createdAt)})</span></span>
              <span className="font-semibold">{inr(r.amount)}</span>
            </li>
          ))}
          {refs.data?.rows.length === 0 && <li className="py-2 text-muted-foreground">No referred purchases yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
