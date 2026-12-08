import { useQuery } from '@tanstack/react-query';
import { Mail, MessageSquare } from 'lucide-react';
import { Badge, Skeleton } from 'cim-atoms';
import { listMessages } from '@/lib/lms';
import { Card, EmptyState, PageHeader, formatDate } from '@/components/ui/kit';

export default function Messages() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'messages'],
    queryFn: listMessages,
  });

  return (
    <div>
      <PageHeader title="Messages" subtitle="Enquiries from the website and problems students report on questions." />

      {isError && <p role="alert" className="text-sm text-destructive">Could not load messages.</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Mail className="h-5 w-5 text-primary" /> Website enquiries
            {data && <Badge variant="secondary">{data.enquiries.length}</Badge>}
          </h3>
          {isLoading && <Skeleton className="h-32 w-full" />}
          {data && data.enquiries.length === 0 && (
            <EmptyState icon={<Mail className="h-8 w-8" />} title="No enquiries yet" text="Messages sent from the contact form appear here." />
          )}
          <ul className="divide-y divide-border">
            {data?.enquiries.map((m) => (
              <li key={m.id} className="py-4">
                <p className="font-semibold">{m.name || 'Someone'}</p>
                <p className="text-sm text-muted-foreground">
                  {m.email}
                  {m.contact ? ` · ${m.contact}` : ''}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <MessageSquare className="h-5 w-5 text-primary" /> Question feedback
            {data && <Badge variant="secondary">{data.feedbacks.length}</Badge>}
          </h3>
          {isLoading && <Skeleton className="h-32 w-full" />}
          {data && data.feedbacks.length === 0 && (
            <EmptyState icon={<MessageSquare className="h-8 w-8" />} title="No feedback yet" text="Students can report a problem from any question in a test." />
          )}
          <ul className="divide-y divide-border">
            {data?.feedbacks.map((f) => (
              <li key={f.id} className="py-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold">{f.email || 'Student'}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(f.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm">{f.feedback}</p>
                <p className="mt-1 text-xs text-muted-foreground">Question {f.questionId}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
