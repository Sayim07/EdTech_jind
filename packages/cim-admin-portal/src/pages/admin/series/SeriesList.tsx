import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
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
  Skeleton,
} from 'cim-atoms';
import type { TestSeries } from 'cim-atoms';
import { deleteSeries, listSeries } from '@/lib/sales';
import { EmptyState, PageHeader, inr } from '@/components/ui/kit';
import { panelPath } from '@/lib/panel';
import { useMine } from '@/lib/mine';

export default function SeriesList() {
  const qc = useQueryClient();
  const mine = useMine();
  const { data: all = [], isLoading, isError } = useQuery({ queryKey: ['admin', 'series'], queryFn: listSeries });
  const data = mine(all);
  const [toDelete, setToDelete] = useState<TestSeries | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => deleteSeries(id),
    onSuccess: () => {
      toast.success('Test series deleted');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: () => toast.error('Could not delete the test series'),
  });

  return (
    <div>
      <PageHeader
        title="Test series"
        subtitle="Timed MCQ tests built from your question bank. Proctored by default."
        actions={
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <Link to={panelPath('/test-series/new')}>
              <Plus /> Create test series
            </Link>
          </Button>
        }
      />

      {isError && <p role="alert" className="text-sm text-destructive">Could not load test series.</p>}
      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      )}

      {!isLoading && data.length === 0 && (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title="No test series yet"
          text="Create a series, add tests, then pick their questions from the question bank."
          action={
            <Button asChild className="h-11 px-6 font-semibold">
              <Link to={panelPath('/test-series/new')}>Create test series</Link>
            </Button>
          }
        />
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.map((s) => (
          <li key={s.id} className="flex flex-col rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={s.status === 'published' ? 'success' : 'warning'}>
                {s.status === 'published' ? 'Live' : 'Draft'}
              </Badge>
              <Badge variant="outline">{s.category}</Badge>
              {s.proctored && (
                <Badge variant="secondary">
                  <ShieldCheck className="h-3 w-3" /> Proctored
                </Badge>
              )}
            </div>
            <h3 className="mt-3 font-bold leading-snug">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {s.testCount ?? 0} tests · {s.price > 0 ? inr(s.price) : 'Free'}
            </p>
            <div className="mt-auto flex gap-2 pt-5">
              <Button asChild className="h-10 flex-1 font-semibold">
                <Link to={`${panelPath()}/test-series/${s.id}`}>
                  <Pencil /> Edit
                </Link>
              </Button>
              <Button variant="outline" className="h-10 w-10 p-0 text-destructive" aria-label={`Delete ${s.title}`} onClick={() => setToDelete(s)}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The series and its tests are removed. Students’ past attempts and your question bank are kept. This cannot be undone.
            </AlertDialogDescription>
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
