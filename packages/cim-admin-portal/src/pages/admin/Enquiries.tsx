import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Input, Skeleton, Textarea } from 'cim-atoms';
import { listEnquiries, saveEnquiry, type Enquiry } from '@/lib/lms';
import { Card, EmptyState, NativeSelect, PageHeader, formatDate } from '@/components/ui/kit';

const STATUS = { new: 'New', contacted: 'Contacted', enrolled: 'Enrolled', closed: 'Closed' } as const;
type Status = keyof typeof STATUS;
const statusOf = (e: Enquiry): Status => e.status ?? 'new';

function Row({ enquiry }: { enquiry: Enquiry }) {
  const qc = useQueryClient();
  const [note, setNote] = useState(enquiry.note ?? '');
  const save = useMutation({
    mutationFn: (status: Status) => saveEnquiry(enquiry.id, { status, note: note.trim() }),
    onSuccess: () => {
      toast.success('Saved');
      void qc.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
    },
    onError: () => toast.error('Could not save'),
  });
  const status = statusOf(enquiry);

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">{enquiry.name || 'Someone'}</p>
        <div className="flex items-center gap-2">
          {enquiry.createdAt ? <span className="text-xs text-muted-foreground">{formatDate(enquiry.createdAt)}</span> : null}
          <Badge variant={status === 'new' ? 'warning' : status === 'enrolled' ? 'success' : 'secondary'}>{STATUS[status]}</Badge>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {enquiry.contact && (
          <a className="flex items-center gap-1.5 font-medium text-primary hover:underline" href={`tel:${enquiry.contact}`}>
            <Phone className="h-4 w-4" /> {enquiry.contact}
          </a>
        )}
        {enquiry.email && (
          <a className="flex items-center gap-1.5 font-medium text-primary hover:underline" href={`mailto:${enquiry.email}`}>
            <Mail className="h-4 w-4" /> {enquiry.email}
          </a>
        )}
      </div>
      <p className="whitespace-pre-wrap text-sm">{enquiry.message}</p>
      <Textarea aria-label="Office note" placeholder="Note what was said, and when to follow up" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="Status" className="h-10 w-40" value={status} disabled={save.isPending} onChange={(e) => save.mutate(e.target.value as Status)}>
          {Object.entries(STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <Button className="h-10" loading={save.isPending} disabled={note.trim() === (enquiry.note ?? '')} onClick={() => save.mutate(status)}>
          Save note
        </Button>
      </div>
    </Card>
  );
}

export default function Enquiries() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin', 'enquiries'], queryFn: listEnquiries });
  const [only, setOnly] = useState<Status | ''>('');
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const shown = (data ?? []).filter(
    (e) => (!only || statusOf(e) === only) && (!term || `${e.name} ${e.email} ${e.contact} ${e.message} ${e.note}`.toLowerCase().includes(term)),
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Enquiries" subtitle="Everyone who sent a message from the website. Mark where each one stands and note the follow-up." />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Search enquiries" placeholder="Search name, phone, email or message" className="h-11 sm:max-w-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
        <NativeSelect aria-label="Show" className="sm:w-56" value={only} onChange={(e) => setOnly(e.target.value as Status | '')}>
          <option value="">All ({data?.length ?? 0})</option>
          {Object.entries(STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label} ({(data ?? []).filter((e) => statusOf(e) === value).length})
            </option>
          ))}
        </NativeSelect>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">Could not load enquiries.</p>}
      {isLoading && <Skeleton className="h-40 w-full" />}
      {data && shown.length === 0 && (
        <EmptyState icon={<Mail className="h-8 w-8" />} title={data.length ? 'No enquiry matches' : 'No enquiries yet'} text="Messages sent from the contact form on the website appear here." />
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {shown.map((e) => (
          <Row key={e.id} enquiry={e} />
        ))}
      </div>
    </div>
  );
}
