import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Checkbox, Input, Skeleton, cn } from 'cim-atoms';
import { addDoc, collection, db, deleteDoc, doc, getDoc, getDocs, query, rpc, setDoc, where } from 'cim-cloud';
import { Card, EmptyState, Field, NativeSelect, PageHeader } from '@/components/ui/kit';
import { useAuthStore } from '@/store/auth';

interface Batch {
  id: string;
  name: string;
  courseIds?: string[];
  seriesIds?: string[];
}
interface Member {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
}

const rows = async <T,>(name: string) => (await getDocs(collection(db, name))).docs.map((d) => ({ ...d.data(), id: d.id }) as T);
const today = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

/** Classroom batches: who is in them, what they get, and attendance. */
export default function Batches() {
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const isAdmin = me?.role === 'admin' || me?.role === 'developer';
  const [openId, setOpenId] = useState('');
  const [name, setName] = useState('');

  const batches = useQuery({ queryKey: ['batches'], queryFn: () => rows<Batch>('batches') });
  const open = batches.data?.find((b) => b.id === openId);

  const create = useMutation({
    mutationFn: () => addDoc(collection(db, 'batches'), { name: name.trim(), courseIds: [], seriesIds: [], createdAt: Date.now() }),
    onSuccess: () => {
      setName('');
      void qc.invalidateQueries({ queryKey: ['batches'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not create the batch'),
  });

  if (open) return <BatchDetail key={open.id} batch={open} isAdmin={isAdmin} back={() => setOpenId('')} />;

  return (
    <div>
      <PageHeader title="Batches" subtitle="Group classroom students (Class 11, Class 12, droppers) and take attendance." />
      {isAdmin && (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) create.mutate();
          }}
        >
          <Input aria-label="New batch name" placeholder="New batch name, e.g. Banking 2027 Weekend" className="h-11 max-w-md" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" className="h-11" loading={create.isPending}>
            <Plus /> Add batch
          </Button>
        </form>
      )}
      {batches.isLoading && <Skeleton className="h-32 w-full" />}
      {batches.data?.length === 0 && <EmptyState icon={<Users className="h-10 w-10" />} title="No batches yet" />}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {batches.data?.map((b) => (
          <li key={b.id}>
            <button type="button" onClick={() => setOpenId(b.id)} className="w-full rounded-xl border border-border bg-card p-5 text-left hover:bg-muted">
              <p className="font-bold">{b.name}</p>
              <p className="text-sm text-muted-foreground">
                {b.courseIds?.length ?? 0} courses · {b.seriesIds?.length ?? 0} test series
              </p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BatchDetail({ batch, isAdmin, back }: { batch: Batch; isAdmin: boolean; back: () => void }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'attendance' | 'members' | 'contents'>('attendance');
  const [date, setDate] = useState(today);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [pick, setPick] = useState('');

  const members = useQuery({
    queryKey: ['batch-members', batch.id],
    queryFn: async () => (await getDocs(query(collection(db, 'batchMembers'), where('batchId', '==', batch.id)))).docs.map((d) => ({ ...d.data(), id: d.id }) as Member),
  });
  const saved = useQuery({
    queryKey: ['attendance', batch.id, date],
    queryFn: async () => ((await getDoc(doc(db, 'attendance', `${batch.id}_${date}`))).data()?.marks ?? {}) as Record<string, string>,
  });
  const students = useQuery({
    queryKey: ['batch-students'],
    enabled: isAdmin && tab === 'members',
    queryFn: async () => (await rows<{ id: string; name?: string; email?: string; role?: string }>('users')).filter((u) => !u.role || u.role === 'student'),
  });
  const courses = useQuery({ queryKey: ['batch-courses'], queryFn: () => rows<{ id: string; title: string }>('courses') });
  const series = useQuery({ queryKey: ['batch-series'], queryFn: () => rows<{ id: string; title: string }>('testSeries') });

  const marks = draft ?? saved.data ?? {};

  const saveAttendance = useMutation({
    mutationFn: async () => {
      const all = Object.fromEntries((members.data ?? []).map((m) => [m.userId, marks[m.userId] ?? 'P']));
      await setDoc(doc(db, 'attendance', `${batch.id}_${date}`), { batchId: batch.id, date, marks: all });
    },
    onSuccess: () => {
      toast.success('Attendance saved');
      void qc.invalidateQueries({ queryKey: ['attendance', batch.id, date] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });

  const add = useMutation({
    mutationFn: () => rpc('addToBatch', { batchId: batch.id, userIds: [pick] }),
    onSuccess: () => {
      setPick('');
      toast.success('Student added with the batch courses');
      void qc.invalidateQueries({ queryKey: ['batch-members', batch.id] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not add'),
  });

  const removeMember = async (m: Member) => {
    if (!window.confirm(`Remove ${m.userName || m.userEmail} from this batch? Courses already given stay.`)) return;
    await deleteDoc(doc(db, 'batchMembers', m.id));
    void qc.invalidateQueries({ queryKey: ['batch-members', batch.id] });
  };

  const toggle = async (field: 'courseIds' | 'seriesIds', id: string) => {
    const now = batch[field] ?? [];
    await setDoc(doc(db, 'batches', batch.id), { [field]: now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(0, 5) }, { merge: true });
    void qc.invalidateQueries({ queryKey: ['batches'] });
  };

  const inBatch = new Set(members.data?.map((m) => m.userId));

  return (
    <div>
      <button type="button" onClick={back} className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" /> All batches
      </button>
      <PageHeader title={batch.name} subtitle={`${members.data?.length ?? 0} students`} />
      <div className="mb-4 flex gap-2" role="tablist">
        {(['attendance', 'members', ...(isAdmin ? ['contents'] : [])] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t as typeof tab)} className={cn('h-10 rounded-full border px-4 text-sm font-medium capitalize', tab === t ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
            {t === 'contents' ? 'Courses and tests' : t}
          </button>
        ))}
      </div>

      {tab === 'attendance' && (
        <Card>
          <Field label="Date" htmlFor="att-date">
            <Input id="att-date" type="date" className="h-11 max-w-52" value={date} onChange={(e) => { setDate(e.target.value); setDraft(null); }} />
          </Field>
          {!members.data?.length && <p className="mt-4 text-sm text-muted-foreground">Add students to this batch first.</p>}
          <ul className="mt-3 divide-y divide-border">
            {members.data?.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate text-sm font-medium">{m.userName || m.userEmail}</span>
                <span className="flex gap-1" role="radiogroup" aria-label={`Attendance of ${m.userName}`}>
                  {[['P', 'Present'], ['L', 'Late'], ['A', 'Absent']].map(([v, label]) => {
                    const on = (marks[m.userId] ?? 'P') === v;
                    return (
                      <button key={v} type="button" role="radio" aria-checked={on} aria-label={label} onClick={() => setDraft({ ...marks, [m.userId]: v })} className={cn('h-10 w-10 rounded-md border text-sm font-bold', on ? (v === 'A' ? 'border-destructive bg-destructive text-white' : v === 'L' ? 'border-amber-500 bg-amber-500 text-white' : 'border-success bg-success text-white') : 'border-border')}>
                        {v}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
          {!!members.data?.length && (
            <Button className="mt-4 h-11" onClick={() => saveAttendance.mutate()} loading={saveAttendance.isPending}>
              Save attendance
            </Button>
          )}
        </Card>
      )}

      {tab === 'members' && (
        <Card>
          {isAdmin && (
            <div className="mb-4 flex gap-2">
              <NativeSelect aria-label="Student to add" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Add a student…</option>
                {students.data?.filter((s) => !inBatch.has(s.id)).map((s) => (
                  <option key={s.id} value={s.id}>{s.name || s.email} · {s.email}</option>
                ))}
              </NativeSelect>
              <Button className="h-11" disabled={!pick} loading={add.isPending} onClick={() => add.mutate()}>Add</Button>
            </div>
          )}
          <p className="mb-2 text-xs text-muted-foreground">New students: add them first under Students, then put them in the batch.</p>
          <ul className="divide-y divide-border">
            {members.data?.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">{m.userName || m.userEmail} <span className="text-muted-foreground">· {m.userEmail}</span></span>
                {isAdmin && (
                  <button type="button" aria-label="Remove from batch" onClick={() => removeMember(m)}><X className="h-4 w-4" /></button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tab === 'contents' && (
        <div className="grid gap-4 md:grid-cols-2">
          {([['Courses', 'courseIds', courses.data], ['Test series', 'seriesIds', series.data]] as const).map(([label, field, items]) => (
            <Card key={field}>
              <h3 className="mb-3 font-bold">{label} given to this batch (up to 5)</h3>
              <ul className="space-y-2">
                {items?.map((i) => (
                  <li key={i.id}>
                    <label className="flex items-center gap-3 text-sm">
                      <Checkbox checked={batch[field]?.includes(i.id) ?? false} onCheckedChange={() => toggle(field, i.id)} /> {i.title}
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">Applies to students you add from now on.</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
