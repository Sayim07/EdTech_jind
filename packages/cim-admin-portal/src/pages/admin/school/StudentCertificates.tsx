import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { Card, NativeSelect } from '@/components/ui/kit';

type Part = { ready: boolean; code: string | null };
type Status = { modules: (Part & { sectionId: string; title: string; done: number; total: number; unchecked: number })[]; whole: Part };

/** One student's certificates in a course: a module's, or the whole course's. */
export default function StudentCertificates({ studentId, courses }: { studentId: string; courses: { courseId: string; courseTitle?: string }[] }) {
  const [courseId, setCourseId] = useState('');
  const status = useQuery({
    queryKey: ['admin', 'certificate-status', studentId, courseId],
    enabled: !!courseId,
    queryFn: () => rpc<Status>('certificateStatus', { userId: studentId, courseId }),
  });
  const issue = useMutation({
    mutationFn: (sectionId: string | null) => rpc('issueCertificate', { userId: studentId, courseId, sectionId }),
    onSuccess: () => {
      toast.success('Certificate issued');
      void status.refetch();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'That did not work'),
  });

  const action = (part: Part, sectionId: string | null) =>
    part.code ? (
      <a className="text-sm font-semibold text-primary hover:underline" href={`/verify/${part.code}`} target="_blank" rel="noreferrer">
        {part.code}
      </a>
    ) : (
      <Button variant={part.ready ? 'default' : 'outline'} className="h-9" loading={issue.isPending && issue.variables === sectionId} onClick={() => issue.mutate(sectionId)}>
        Issue
      </Button>
    );

  return (
    <Card>
      <h3 className="mb-3 font-bold">Certificates</h3>
      <NativeSelect aria-label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
        <option value="">Choose a course…</option>
        {courses.map((c) => (
          <option key={c.courseId} value={c.courseId}>
            {c.courseTitle || c.courseId}
          </option>
        ))}
      </NativeSelect>
      {status.data && (
        <ul className="mt-3 divide-y divide-border text-sm">
          <li className="flex items-center gap-3 py-2.5">
            <span className="flex-1 font-semibold">Whole course</span>
            {status.data.whole.ready && !status.data.whole.code && <Badge variant="success">Finished</Badge>}
            {action(status.data.whole, null)}
          </li>
          {status.data.modules.map((m) => (
            <li key={m.sectionId} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block">{m.title}</span>
                <span className="text-xs text-muted-foreground">
                  {m.done}/{m.total} lessons{m.unchecked ? ` · ${m.unchecked} assignment not checked` : ''}
                </span>
              </span>
              {m.ready && !m.code && <Badge variant="success">Finished</Badge>}
              {action(m, m.sectionId)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
