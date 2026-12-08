import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { Card } from '@/components/ui/kit';

type Waiting = { userId: string; userName: string; sectionId: string | null; title: string; at: number };

/** Students who finished a module or the course, where the institute issues certificates itself. */
export default function CertificatesWaiting({ courseId }: { courseId: string }) {
  const list = useQuery({
    queryKey: ['admin', 'certificates-due', courseId],
    queryFn: async () => (await rpc<{ waiting: Waiting[] }>('certificatesDue', { courseId })).waiting,
  });
  const issue = useMutation({
    mutationFn: (w: Waiting) => rpc('issueCertificate', { userId: w.userId, courseId, sectionId: w.sectionId }),
    onSuccess: () => {
      toast.success('Certificate issued');
      void list.refetch();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'That did not work'),
  });

  if (!list.data?.length) return null;
  return (
    <Card className="mt-6">
      <h3 className="mb-3 text-lg font-bold">Certificates waiting for you</h3>
      <ul className="divide-y divide-border">
        {list.data.map((w) => (
          <li key={`${w.userId}_${w.sectionId}`} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{w.userName}</p>
              <p className="text-sm text-muted-foreground">{w.title}</p>
            </div>
            <Button className="h-10" loading={issue.isPending && issue.variables === w} onClick={() => issue.mutate(w)}>
              Issue certificate
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
