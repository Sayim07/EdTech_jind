import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button, Checkbox, Input } from 'cim-atoms';
import { collection, db, doc, getDocs, query, setDoc, where } from 'cim-cloud';
import { Card, Field } from '@/components/ui/kit';
import { useAuthStore } from '@/store/auth';

interface Product {
  id: string;
  earlyPrice?: number | null;
  earlyUntil?: number | null;
  validityDays?: number | null;
  facultyIds?: string[];
}

const toDay = (ms?: number | null) => (ms ? new Date(ms + 5.5 * 3600000).toISOString().slice(0, 10) : '');

/** Early-bird price, how long access lasts and which faculty may edit. Saved on its own. */
export default function SellingCard({ collectionName, product }: { collectionName: 'courses' | 'testSeries'; product: Product }) {
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const isAdmin = me?.role === 'admin' || me?.role === 'developer';
  const [earlyPrice, setEarlyPrice] = useState(String(product.earlyPrice ?? ''));
  const [earlyUntil, setEarlyUntil] = useState(toDay(product.earlyUntil));
  const [days, setDays] = useState(String(product.validityDays || ''));
  const [faculty, setFaculty] = useState<string[]>(product.facultyIds ?? []);

  const staff = useQuery({
    queryKey: ['faculty-list'],
    enabled: isAdmin,
    queryFn: async () => (await getDocs(query(collection(db, 'users'), where('role', '==', 'faculty')))).docs.map((d) => ({ id: d.id, name: String(d.data().name || d.data().email) })),
  });

  const save = useMutation({
    mutationFn: () => {
      const early = earlyPrice !== '' && earlyUntil !== '';
      return setDoc(
        doc(db, collectionName, product.id),
        {
          earlyPrice: early ? Math.max(0, Math.round(Number(earlyPrice))) : null,
          // To the end of that day, Indian time
          earlyUntil: early ? new Date(`${earlyUntil}T23:59:59+05:30`).getTime() : null,
          validityDays: Number(days) > 0 ? Math.round(Number(days)) : null,
          ...(isAdmin ? { facultyIds: faculty } : {}),
        },
        { merge: true },
      );
    },
    onSuccess: () => {
      toast.success('Saved');
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });

  return (
    <Card className="mt-6 space-y-4">
      <h3 className="text-lg font-bold">Offer, access and faculty</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Early-bird price ₹" htmlFor="sc-p"><Input id="sc-p" type="number" min={0} className="h-11" value={earlyPrice} onChange={(e) => setEarlyPrice(e.target.value)} /></Field>
        <Field label="Early-bird until" htmlFor="sc-u"><Input id="sc-u" type="date" className="h-11" value={earlyUntil} onChange={(e) => setEarlyUntil(e.target.value)} /></Field>
        <Field label="Access lasts (days)" htmlFor="sc-d" hint="Empty means for ever."><Input id="sc-d" type="number" min={1} className="h-11" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
      </div>
      {isAdmin && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Faculty who may edit this</legend>
          {!staff.data?.length && <p className="text-sm text-muted-foreground">No faculty accounts yet (add them under Staff).</p>}
          <div className="flex flex-wrap gap-4">
            {staff.data?.map((f) => (
              <label key={f.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={faculty.includes(f.id)} onCheckedChange={(on) => setFaculty((all) => (on ? [...all, f.id] : all.filter((x) => x !== f.id)))} /> {f.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Button className="h-11" onClick={() => save.mutate()} loading={save.isPending}>Save offer and access</Button>
    </Card>
  );
}
