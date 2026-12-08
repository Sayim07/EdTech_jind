import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  COURSE_CATEGORIES,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
  Textarea,
  percentOff,
} from 'cim-atoms';
import type { Bundle, BundleItem } from 'cim-atoms';
import { deleteBundle, listBundles, listSeries, saveBundle } from '@/lib/sales';
import { listCourses } from '@/lib/lms';
import { EmptyState, Field, NativeSelect, PageHeader, inr } from '@/components/ui/kit';

interface Draft {
  id?: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  price: string;
  mrp: string;
  status: 'draft' | 'published';
  items: BundleItem[];
}

const EMPTY: Draft = {
  title: '',
  subtitle: '',
  description: '',
  category: 'Management',
  price: '',
  mrp: '',
  status: 'draft',
  items: [],
};

export default function Bundles() {
  const qc = useQueryClient();
  const bundles = useQuery({ queryKey: ['admin', 'bundles'], queryFn: listBundles });
  const courses = useQuery({ queryKey: ['admin', 'courses'], queryFn: listCourses });
  const series = useQuery({ queryKey: ['admin', 'series'], queryFn: listSeries });

  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<Bundle | null>(null);

  useEffect(() => setError(''), [draft]);

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      await saveBundle({
        id: d.id,
        title: d.title.trim(),
        subtitle: d.subtitle.trim() || undefined,
        description: d.description.trim(),
        category: d.category,
        price: Number(d.price) || 0,
        mrp: Number(d.mrp) || 0,
        status: d.status,
        items: d.items,
      });
    },
    onSuccess: () => {
      toast.success('Bundle saved');
      setDraft(null);
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: () => toast.error('Could not save the bundle'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteBundle(id),
    onSuccess: () => {
      toast.success('Bundle deleted');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  const toggleItem = (item: BundleItem) =>
    setDraft((d) => {
      if (!d) return d;
      const has = d.items.some((i) => i.kind === item.kind && i.refId === item.refId);
      return {
        ...d,
        items: has ? d.items.filter((i) => !(i.kind === item.kind && i.refId === item.refId)) : [...d.items, item],
      };
    });

  // What the items would cost bought separately
  const separateTotal = (d: Draft) =>
    d.items.reduce((sum, i) => {
      const p =
        i.kind === 'course'
          ? courses.data?.find((c) => c.id === i.refId)?.price
          : series.data?.find((s) => s.id === i.refId)?.price;
      return sum + (p ?? 0);
    }, 0);

  const submit = () => {
    if (!draft) return;
    if (draft.title.trim().length < 3) return setError('Give the bundle a title.');
    if (draft.description.trim().length < 10) return setError('Add a short description.');
    if (draft.items.length < 2) return setError('A bundle needs at least two items.');
    if (draft.price === '' || Number(draft.price) < 0) return setError('Enter a price (0 for free).');
    save.mutate(draft);
  };

  const list = bundles.data ?? [];

  return (
    <div>
      <PageHeader
        title="Bundles"
        subtitle="Sell courses and test series together at one price."
        actions={
          <Button className="h-11 rounded-full px-5 font-semibold" onClick={() => setDraft(EMPTY)}>
            <Plus /> Create bundle
          </Button>
        }
      />

      {bundles.isLoading && <Skeleton className="h-40 w-full" />}
      {!bundles.isLoading && list.length === 0 && (
        <EmptyState
          icon={<Package className="h-10 w-10" />}
          title="No bundles yet"
          text="Create a bundle to sell a course and its test series together at a saving."
          action={
            <Button className="h-11 px-6 font-semibold" onClick={() => setDraft(EMPTY)}>
              Create bundle
            </Button>
          }
        />
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((b) => (
          <li key={b.id} className="flex flex-col rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={b.status === 'published' ? 'success' : 'warning'}>{b.status === 'published' ? 'Live' : 'Draft'}</Badge>
              <Badge variant="outline">{b.category}</Badge>
              {percentOff(b.price, b.mrp) > 0 && <Badge variant="default">{percentOff(b.price, b.mrp)}% off</Badge>}
            </div>
            <h3 className="mt-3 font-bold leading-snug">{b.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {b.items.length} items · {b.price > 0 ? inr(b.price) : 'Free'}
            </p>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {b.items.slice(0, 4).map((i) => (
                <li key={`${i.kind}-${i.refId}`} className="truncate">
                  {i.kind === 'course' ? 'Course' : 'Test series'}: {i.title}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex gap-2 pt-5">
              <Button
                className="h-10 flex-1 font-semibold"
                onClick={() =>
                  setDraft({
                    id: b.id,
                    title: b.title,
                    subtitle: b.subtitle ?? '',
                    description: b.description,
                    category: b.category,
                    price: String(b.price),
                    mrp: String(b.mrp),
                    status: b.status,
                    items: b.items,
                  })
                }
              >
                <Pencil /> Edit
              </Button>
              <Button variant="outline" className="h-10 w-10 p-0 text-destructive" aria-label={`Delete ${b.title}`} onClick={() => setToDelete(b)}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto p-6 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Edit bundle' : 'Create bundle'}</DialogTitle>
            <DialogDescription>Choose what is inside, then set one price for all of it.</DialogDescription>
          </DialogHeader>

          {draft && (
            <div className="space-y-4">
              <Field label="Title" htmlFor="b-title">
                <Input id="b-title" className="h-11" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </Field>
              <Field label="Description" htmlFor="b-desc">
                <Textarea id="b-desc" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="b-cat">
                  <NativeSelect id="b-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                    {COURSE_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Status" htmlFor="b-status">
                  <NativeSelect id="b-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft['status'] })}>
                    <option value="draft">Draft (hidden)</option>
                    <option value="published">Live (visible)</option>
                  </NativeSelect>
                </Field>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">What is inside ({draft.items.length} chosen)</legend>
                <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                  {(courses.data ?? []).map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={draft.items.some((i) => i.kind === 'course' && i.refId === c.id)}
                        onChange={() => toggleItem({ kind: 'course', refId: c.id, title: c.title })}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">{c.title}</span>
                      <Badge variant="outline">Course</Badge>
                      <span className="w-16 text-right text-xs text-muted-foreground">{c.price > 0 ? inr(c.price) : 'Free'}</span>
                    </label>
                  ))}
                  {(series.data ?? []).map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={draft.items.some((i) => i.kind === 'series' && i.refId === s.id)}
                        onChange={() => toggleItem({ kind: 'series', refId: s.id, title: s.title })}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">{s.title}</span>
                      <Badge variant="secondary">Series</Badge>
                      <span className="w-16 text-right text-xs text-muted-foreground">{s.price > 0 ? inr(s.price) : 'Free'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Bundle price (₹)" htmlFor="b-price" hint={draft.items.length ? `Bought separately: ${inr(separateTotal(draft))}` : undefined}>
                  <Input id="b-price" type="number" min={0} className="h-11" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                </Field>
                <Field label="List price (₹)" htmlFor="b-mrp" hint="Shown struck through. Optional.">
                  <Input id="b-mrp" type="number" min={0} className="h-11" value={draft.mrp} onChange={(e) => setDraft({ ...draft, mrp: e.target.value })} />
                </Field>
              </div>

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
            <Button loading={save.isPending} className="font-semibold" onClick={submit}>
              Save bundle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>Students who already bought it keep their access to the items inside.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) remove.mutate(toDelete.id);
                setToDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
