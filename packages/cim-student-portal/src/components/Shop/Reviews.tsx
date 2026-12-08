import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Textarea, cn } from 'cim-atoms';
import { collection, db, deleteDoc, doc, getDocs, query, setDoc, where } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';

interface Review {
  id: string;
  userId: string;
  userName?: string;
  rating: number;
  text?: string;
  createdAt: number;
}

const Stars = ({ value, className }: { value: number; className?: string }) => (
  <span className={cn('inline-flex gap-0.5', className)} role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('h-4 w-4', n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')} />)}
  </span>
);

function Form({ mine, save, remove, busy }: { mine?: Review; save: (rating: number, text: string) => void; remove: () => void; busy: boolean }) {
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [text, setText] = useState(mine?.text ?? '');
  return (
    <div className="mb-4 rounded-lg border border-border bg-card p-4">
      <p className="mb-2 text-sm font-semibold">{mine ? 'Your review' : 'Rate it'}</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className="p-1">
            <Star className={cn('h-7 w-7', n <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')} />
          </button>
        ))}
      </div>
      <Textarea aria-label="Your comment" placeholder="A few words (optional)" maxLength={500} rows={2} className="mt-2" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex gap-2">
        <Button className="h-10" disabled={!rating} loading={busy} onClick={() => save(rating, text.trim())}>Save review</Button>
        {mine && <Button variant="ghost" className="h-10" onClick={remove}>Remove</Button>}
      </div>
    </div>
  );
}

/** Star ratings of a course or test series. Only people who have it can write one. */
export default function Reviews({ kind, refId, owned }: { kind: 'course' | 'series'; refId: string; owned: boolean }) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const key = ['reviews', refId];
  const { data = [] } = useQuery({
    queryKey: key,
    queryFn: async () =>
      (await getDocs(query(collection(db, 'reviews'), where('refId', '==', refId)))).docs
        .map((d) => ({ ...d.data(), id: d.id }) as Review)
        .sort((a, b) => b.createdAt - a.createdAt),
  });
  const mine = data.find((r) => r.userId === user?.id);
  const average = data.length ? data.reduce((s, r) => s + r.rating, 0) / data.length : 0;
  const done = () => void qc.invalidateQueries({ queryKey: key });

  const change = useMutation({
    mutationFn: async (next: { rating: number; text: string } | null) => {
      const at = doc(db, 'reviews', `${refId}_${user!.id}`);
      if (!next) return deleteDoc(at);
      await setDoc(at, { userId: user!.id, userName: (user!.name || 'Student').split(' ')[0], kind, refId, ...next, createdAt: Date.now() });
    },
    onSuccess: done,
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save your review'),
  });

  if (!data.length && !(owned && user?.role === 'student')) return null;

  return (
    <section className="mt-8" aria-label="Ratings and reviews">
      <h2 className="mb-3 flex flex-wrap items-center gap-3 text-xl font-bold">
        Reviews
        {data.length > 0 && <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Stars value={average} /> {average.toFixed(1)} from {data.length}</span>}
      </h2>
      {owned && user?.role === 'student' && <Form key={mine?.createdAt ?? 'new'} mine={mine} busy={change.isPending} save={(rating, text) => change.mutate({ rating, text })} remove={() => change.mutate(null)} />}
      <ul className="space-y-3">
        {data.filter((r) => r.text).slice(0, 12).map((r) => (
          <li key={r.id} className="rounded-lg border border-border bg-card p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">{r.userName} <Stars value={r.rating} /></p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{r.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
