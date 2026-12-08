import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input } from 'cim-atoms';
import { collection, db, doc, getDocs, setDoc, writeBatch } from 'cim-cloud';
import { Field, NativeSelect, formatDate, inr } from '@/components/ui/kit';
import { useAuthStore } from '@/store/auth';
import RecordsPage from './RecordsPage';

const list = async (name: string) => (await getDocs(collection(db, name))).docs.map((d) => ({ ...d.data(), id: d.id }) as Record<string, string> & { id: string });

/** "Everyone", one course or one batch */
export function useAudiences() {
  const { data } = useQuery({
    queryKey: ['audiences'],
    queryFn: async () => {
      const [courses, batches] = await Promise.all([list('courses'), list('batches')]);
      return [
        { value: 'all', label: 'Everyone' },
        ...courses.map((c) => ({ value: `course:${c.id}`, label: `Course: ${c.title}` })),
        ...batches.map((b) => ({ value: `batch:${b.id}`, label: `Batch: ${b.name}` })),
      ];
    },
  });
  const options = data ?? [{ value: 'all', label: 'Everyone' }];
  return { options, nameOf: (v: string) => options.find((o) => o.value === (v || 'all'))?.label ?? v };
}

export function Announcements() {
  const { options, nameOf } = useAudiences();
  return (
    <RecordsPage
      collectionName="announcements"
      title="Announcements"
      subtitle="Shown under the bell for the people you choose."
      addLabel="New announcement"
      defaults={{ audience: 'all' }}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'body', label: 'Message', type: 'textarea' },
        { name: 'audience', label: 'Who sees it', type: 'select', options, required: true },
      ]}
      sort={(a, b) => b.createdAt - a.createdAt}
      heading={(r) => r.title}
      detail={(r) => `${nameOf(r.audience)} · ${formatDate(r.createdAt)} · ${r.byName ?? ''}`}
    />
  );
}

export function LiveClasses() {
  const { options, nameOf } = useAudiences();
  const me = useAuthStore((s) => s.user);
  return (
    <RecordsPage
      collectionName="liveClasses"
      title="Live classes"
      subtitle="Timetable with a join link (Google Meet, Zoom or YouTube Live). Add the recording link afterwards."
      addLabel="Schedule a class"
      defaults={{ audience: 'all', durationMin: 60, teacher: me?.name ?? '' }}
      fields={[
        { name: 'title', label: 'Class', required: true },
        { name: 'startsAt', label: 'Starts', type: 'datetime', required: true },
        { name: 'durationMin', label: 'Minutes', type: 'number' },
        { name: 'teacher', label: 'Teacher' },
        { name: 'audience', label: 'For', type: 'select', options, required: true },
        { name: 'joinUrl', label: 'Join link', type: 'url' },
        { name: 'recordingUrl', label: 'Recording link', type: 'url' },
      ]}
      sort={(a, b) => b.startsAt - a.startsAt}
      heading={(r) => r.title}
      detail={(r) => `${new Date(r.startsAt).toLocaleString('en-IN')} · ${nameOf(r.audience)}`}
    />
  );
}

export function Papers() {
  return (
    <RecordsPage
      collectionName="papers"
      folder="papers"
      title="Previous-year papers"
      subtitle="PDFs that logged-in students can open."
      addLabel="Add a paper"
      defaults={{ status: 'published', exam: 'Diploma' }}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'exam', label: 'Exam', hint: 'Certificate, Diploma, Entrance…', required: true },
        { name: 'year', label: 'Year', type: 'number', required: true },
        { name: 'subject', label: 'Subject' },
        { name: 'filePath', label: 'PDF', type: 'file', required: true },
        { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'published', label: 'Published' }, { value: 'draft', label: 'Hidden' }] },
      ]}
      sort={(a, b) => b.year - a.year}
      heading={(r) => r.title}
      detail={(r) => `${r.exam} ${r.year}${r.subject ? ` · ${r.subject}` : ''}${r.status !== 'published' ? ' · hidden' : ''}`}
    />
  );
}

/** Splits one total into monthly instalments, each of which the student can pay online or at the desk. */
function InstalmentPlan({ students, refresh }: { students: { value: string; label: string; name: string; email: string }[]; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [title, setTitle] = useState('Course fee');
  const [total, setTotal] = useState('');
  const [count, setCount] = useState('3');
  const [first, setFirst] = useState('');
  const [busy, setBusy] = useState(false);

  const make = async () => {
    const student = students.find((s) => s.value === userId);
    const n = Math.min(12, Math.max(2, Number(count) || 0));
    const amount = Math.round(Number(total));
    if (!student || !(amount > 0) || !first) return toast.error('Choose the student, the total and the first due date.');
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const each = Math.floor(amount / n);
      for (let i = 0; i < n; i++) {
        const due = new Date(first);
        due.setMonth(due.getMonth() + i);
        batch.set(doc(collection(db, 'fees')), {
          userId,
          userName: student.name,
          userEmail: student.email,
          title: `${title} (instalment ${i + 1} of ${n})`,
          amount: i === n - 1 ? amount - each * (n - 1) : each,
          dueDate: due.toISOString().slice(0, 10),
          status: 'due',
          createdAt: Date.now(),
        });
      }
      await batch.commit();
      toast.success('Instalments created');
      setOpen(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create the plan');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
        Instalment plan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instalment plan</DialogTitle>
            <DialogDescription>One fee per month, adding up to the total.</DialogDescription>
          </DialogHeader>
          <Field label="Student" htmlFor="ip-s">
            <NativeSelect id="ip-s" value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Choose…</option>
              {students.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="For" htmlFor="ip-t"><Input id="ip-t" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Total ₹" htmlFor="ip-a"><Input id="ip-a" type="number" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
            <Field label="Instalments" htmlFor="ip-n"><Input id="ip-n" type="number" min={2} max={12} value={count} onChange={(e) => setCount(e.target.value)} /></Field>
            <Field label="First due" htmlFor="ip-d"><Input id="ip-d" type="date" value={first} onChange={(e) => setFirst(e.target.value)} /></Field>
          </div>
          <Button onClick={make} loading={busy}>Create instalments</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Fees() {
  const { data } = useQuery({ queryKey: ['fee-students'], queryFn: () => list('users') });
  const students = (data ?? [])
    .filter((u) => !u.role || u.role === 'student')
    .map((u) => ({ value: u.id, label: `${u.name || u.email} · ${u.email}`, name: u.name, email: u.email }));
  const who = (id: string) => students.find((s) => s.value === id)?.name || id;

  return (
    <RecordsPage
      collectionName="fees"
      title="Fees"
      subtitle="Classroom fees and instalments. Students see them and can pay online; mark cash payments here."
      addLabel="Add a fee"
      defaults={{ status: 'due' }}
      fields={[
        { name: 'userId', label: 'Student', type: 'select', options: students, required: true },
        { name: 'title', label: 'For', required: true },
        { name: 'amount', label: 'Amount ₹', type: 'number', required: true },
        { name: 'dueDate', label: 'Due date', type: 'date', required: true },
        { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'due', label: 'Due' }, { value: 'paid', label: 'Paid' }] },
        { name: 'method', label: 'How it was paid', hint: 'cash, upi, bank, cheque' },
      ]}
      sort={(a, b) => String(a.dueDate).localeCompare(String(b.dueDate))}
      heading={(r) => `${who(r.userId)} · ${inr(r.amount)}`}
      detail={(r) => `${r.title} · due ${r.dueDate}${r.method ? ` · ${r.method}` : ''}`}
      headerActions={(refresh) => <InstalmentPlan students={students} refresh={refresh} />}
      rowActions={(r, refresh) =>
        r.status === 'paid' ? (
          <Badge variant="success">Paid</Badge>
        ) : (
          <Button
            size="sm"
            className="h-9"
            onClick={async () => {
              await setDoc(doc(db, 'fees', r.id), { status: 'paid', paidAt: Date.now(), method: r.method || 'cash' }, { merge: true });
              refresh();
            }}
          >
            Mark paid
          </Button>
        )
      }
    />
  );
}
