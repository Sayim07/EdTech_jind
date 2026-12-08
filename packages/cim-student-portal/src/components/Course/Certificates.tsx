import { useMutation, useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from 'cim-atoms';
import { rpc } from 'cim-cloud';

type Part = { ready: boolean; code: string | null };
type Status = {
  mode: 'auto' | 'manual';
  courseTitle: string;
  modules: (Part & { sectionId: string; title: string; done: number; total: number; unchecked: number })[];
  whole: Part;
};

/** The student's certificate for each module of a course, and for the whole course. */
export default function Certificates({ courseId, done }: { courseId: string; done: number }) {
  // `done` is in the key so a lesson just finished is counted
  const status = useQuery({ queryKey: ['certificate-status', courseId, done], queryFn: () => rpc<Status>('certificateStatus', { courseId }) });
  const claim = useMutation({
    mutationFn: (sectionId: string | null) => rpc<{ code: string }>('claimCertificate', { courseId, sectionId }),
    onSuccess: () => void status.refetch(),
    onError: (e) => toast.error(e instanceof Error ? e.message : 'That did not work'),
  });
  const at = status.data;
  if (!at) return null;

  const rows = [
    ...at.modules.filter((m) => m.total > 0).map((m) => ({ id: m.sectionId as string | null, title: m.title, part: m as Part, note: `${m.done}/${m.total} lessons${m.unchecked ? ', assignment to be checked' : ''}` })),
    { id: null, title: 'Full course certificate', part: at.whole, note: 'Every module finished' },
  ];

  return (
    <section className="mt-4 rounded-lg border border-border bg-card p-4" aria-label="Certificates">
      <h2 className="flex items-center gap-2 font-bold">
        <Award className="h-5 w-5 text-primary" /> Certificates
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {rows.map((r) => (
          <li key={r.id ?? 'course'} className="flex flex-wrap items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{r.title}</p>
              <p className="text-xs text-muted-foreground">{r.note}</p>
            </div>
            {r.part.code ? (
              <Button asChild className="h-9">
                <Link to={`/verify/${r.part.code}`}>View certificate</Link>
              </Button>
            ) : !r.part.ready ? (
              <span className="text-xs text-muted-foreground">Not finished yet</span>
            ) : at.mode === 'manual' ? (
              <span className="text-xs font-semibold text-success">Finished. The institute will issue it.</span>
            ) : (
              <Button className="h-9" loading={claim.isPending && claim.variables === r.id} onClick={() => claim.mutate(r.id)}>
                Get certificate
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
