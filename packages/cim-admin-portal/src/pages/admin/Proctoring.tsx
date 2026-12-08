import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
  cn,
} from 'cim-atoms';
import type { TestAttempt } from 'cim-atoms';
import { listAttempts, photoUrl, setDecision } from '@/lib/sales';
import { EmptyState, PageHeader } from '@/components/ui/kit';

type Filter = 'pending' | 'suspicious' | 'valid' | 'all';

const when = (ms?: number) =>
  ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '–';

function Photo({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    photoUrl(path)
      .then((u) => !cancelled && setUrl(u))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [path]);

  return (
    <figure className="overflow-hidden rounded-lg border border-border bg-muted">
      <div className="flex aspect-[4/3] items-center justify-center">
        {url ? (
          <img src={url} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="text-xs text-muted-foreground">{failed ? 'Could not load' : 'Loading…'}</span>
        )}
      </div>
      <figcaption className="px-2 py-1.5 text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

function ReviewDialog({ attempt, onClose, onDecide }: { attempt: TestAttempt | null; onClose: () => void; onDecide: (d: 'valid' | 'suspicious') => void }) {
  return (
    <Dialog open={!!attempt} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto p-6 sm:max-w-3xl">
        {attempt && (
          <>
            <DialogHeader>
              <DialogTitle>
                {attempt.userName || attempt.userEmail} · {attempt.testTitle}
              </DialogTitle>
              <DialogDescription>
                {attempt.seriesTitle} · started {when(attempt.startedAt)} · {attempt.status === 'auto_submitted' ? 'submitted automatically' : attempt.status === 'submitted' ? 'submitted' : 'in progress'}
                {typeof attempt.score === 'number' ? ` · ${attempt.score}/${attempt.maxScore}` : ''}
              </DialogDescription>
            </DialogHeader>

            <section>
              <h3 className="mb-2 text-sm font-semibold">Identity check</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {attempt.selfiePath ? <Photo path={attempt.selfiePath} label="Selfie before the test" /> : <p className="text-sm text-muted-foreground">No selfie (developer bypass).</p>}
                {attempt.idPath && <Photo path={attempt.idPath} label="ID card" />}
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold">Photos taken during the test ({attempt.photos?.length ?? 0})</h3>
              {(attempt.photos?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">None.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {attempt.photos.map((p, i) => (
                    <Photo key={p} path={p} label={`Photo ${i + 1}`} />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold">Violations ({attempt.violations?.length ?? 0})</h3>
              {(attempt.violations?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No violations were recorded.</p>
              ) : (
                <ol className="space-y-1.5 rounded-lg border border-border p-3 text-sm">
                  {attempt.violations.map((v, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span>{v.type.replace(/_/g, ' ')}</span>
                      <span className="text-muted-foreground">{when(v.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button className="h-11 font-semibold" onClick={() => onDecide('valid')}>
                <ShieldCheck /> Mark valid
              </Button>
              <Button variant="outline" className="h-11 border-destructive font-semibold text-destructive" onClick={() => onDecide('suspicious')}>
                <ShieldAlert /> Mark suspicious
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Proctoring review: photos, violations and a verdict for every proctored attempt. */
export default function Proctoring() {
  const qc = useQueryClient();
  const { data = [], isLoading, isError } = useQuery({ queryKey: ['admin', 'attempts'], queryFn: listAttempts });
  const [filter, setFilter] = useState<Filter>('pending');
  const [open, setOpen] = useState<TestAttempt | null>(null);

  const decide = useMutation({
    mutationFn: ({ id, d }: { id: string; d: 'valid' | 'suspicious' }) => setDecision(id, d),
    onSuccess: () => {
      toast.success('Decision saved');
      setOpen(null);
      qc.invalidateQueries({ queryKey: ['admin', 'attempts'] });
    },
    onError: () => toast.error('Could not save the decision'),
  });

  const proctored = data.filter((a) => a.proctored);
  const rows = proctored.filter((a) => filter === 'all' || a.decision === filter);
  const pending = proctored.filter((a) => a.decision === 'pending').length;

  const tabs: { id: Filter; label: string }[] = [
    { id: 'pending', label: `To review (${pending})` },
    { id: 'suspicious', label: 'Suspicious' },
    { id: 'valid', label: 'Valid' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div>
      <PageHeader title="Proctoring" subtitle="Check each proctored attempt: photos, violations, then a verdict." />

      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter attempts">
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
      {isError && <p role="alert" className="text-sm text-destructive">Could not load attempts.</p>}
      {!isLoading && rows.length === 0 && (
        <EmptyState icon={<Camera className="h-10 w-10" />} title="Nothing to review" text="Proctored attempts appear here after students take a test." />
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.userName || a.userEmail}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {a.testTitle} · {when(a.startedAt)}
                </p>
              </div>
              <Badge variant="outline">{a.violations?.length ?? 0} violations</Badge>
              <Badge variant="outline">{a.photos?.length ?? 0} photos</Badge>
              {a.status === 'auto_submitted' && <Badge variant="warning">Auto-submitted</Badge>}
              <Badge variant={a.decision === 'valid' ? 'success' : a.decision === 'suspicious' ? 'destructive' : 'secondary'}>
                {a.decision === 'pending' ? 'Not reviewed' : a.decision}
              </Badge>
              <Button size="sm" className="h-9" onClick={() => setOpen(a)}>
                Review
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ReviewDialog attempt={open} onClose={() => setOpen(null)} onDecide={(d) => open && decide.mutate({ id: open.id, d })} />
    </div>
  );
}
