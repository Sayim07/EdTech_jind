import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox, Mail, Phone } from 'lucide-react';
import { Button, Skeleton } from 'cim-atoms';
import { getDb } from '@/backend/db';
import { Card, EmptyState, PageHeader, formatDate } from '@/components/ui/kit';

const STATUSES = [
  ['new', 'New'],
  ['contacted', 'Contacted'],
  ['admitted', 'Admitted'],
  ['closed', 'Closed'],
] as const;

interface Application {
  id: string;
  name: string;
  email: string;
  phone: string;
  programme: string;
  qualification?: string;
  city?: string;
  dob?: string;
  message?: string;
  status: (typeof STATUSES)[number][0];
  createdAt: number;
}

async function listApplications(): Promise<Application[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'applications'));
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Application, 'id'>), id: d.id })).sort((a, b) => b.createdAt - a.createdAt);
}

export default function Applications() {
  const client = useQueryClient();
  const [filter, setFilter] = useState<Application['status']>('new');
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin', 'applications'], queryFn: listApplications });

  const move = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Application['status'] }) => {
      const { database, doc, updateDoc } = await getDb();
      await updateDoc(doc(database, 'applications', id), { status });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'applications'] }),
  });

  const shown = (data ?? []).filter((a) => a.status === filter);

  return (
    <div>
      <PageHeader title="Applications" subtitle="Admission applications sent from the website." />

      <div role="group" aria-label="Status" className="mb-4 flex gap-2 overflow-x-auto">
        {STATUSES.map(([value, label]) => (
          <Button key={value} variant={filter === value ? 'default' : 'outline'} aria-pressed={filter === value} className="h-10 shrink-0 rounded-full px-4" onClick={() => setFilter(value)}>
            {label} ({(data ?? []).filter((a) => a.status === value).length})
          </Button>
        ))}
      </div>

      {isError && <p role="alert" className="text-sm text-destructive">Could not load applications.</p>}
      {move.isError && <p role="alert" className="mb-3 text-sm text-destructive">Could not change the status. Try again.</p>}

      <Card>
        {isLoading && <Skeleton className="h-32 w-full" />}
        {data && shown.length === 0 && <EmptyState icon={<Inbox className="h-8 w-8" />} title="Nothing here" text="Applications with this status appear in this list." />}
        <ul className="divide-y divide-border">
          {shown.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 py-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0">
                <p className="font-semibold">{a.name}</p>
                <p className="text-sm font-medium text-primary">{a.programme}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[a.qualification, a.city, a.dob && `Born ${a.dob}`, formatDate(a.createdAt)].filter(Boolean).join(' · ')}
                </p>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  <a className="inline-flex min-h-9 items-center gap-1.5 hover:underline" href={`tel:${a.phone}`}>
                    <Phone className="h-4 w-4" /> {a.phone}
                  </a>
                  <a className="inline-flex min-h-9 items-center gap-1.5 break-all hover:underline" href={`mailto:${a.email}`}>
                    <Mail className="h-4 w-4" /> {a.email}
                  </a>
                </p>
                {a.message && <p className="mt-1 whitespace-pre-wrap text-sm">{a.message}</p>}
              </div>
              <label className="shrink-0">
                <span className="sr-only">Status of {a.name}</span>
                <select
                  value={a.status}
                  disabled={move.isPending}
                  onChange={(e) => move.mutate({ id: a.id, status: e.target.value as Application['status'] })}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {STATUSES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
