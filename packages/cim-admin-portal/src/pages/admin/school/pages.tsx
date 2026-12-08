import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from 'cim-atoms';
import { ChatScreen } from 'cim-atoms/connected/chat';
import { InvoiceView, StudentReport } from 'cim-atoms/connected/school';
import { collection, db, doc, getDoc, getDocs, query, rpc, where } from 'cim-cloud';
import { Card, NativeSelect, PageHeader } from '@/components/ui/kit';
import { useAuthStore } from '@/store/auth';
import { panelPath } from '@/lib/panel';
import AddStudentDialog, { CopyLink } from './AddStudentDialog';

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

export function Chat() {
  const me = useAuthStore((s) => s.user);
  if (!me) return null;
  return <ChatScreen meId={me.id} isStaff />;
}

export function Invoice() {
  const { orderId = '' } = useParams();
  return (
    <div>
      <Link to={panelPath('/payments')} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground print:hidden">
        <ArrowLeft className="h-4 w-4" /> Orders
      </Link>
      <InvoiceView orderId={orderId} />
    </div>
  );
}

/** One student: report, certificates, password link, enrolling and billing. */
export function StudentDetail() {
  const { studentId = '' } = useParams();
  const me = useAuthStore((s) => s.user);
  const [adding, setAdding] = useState(false);
  const [courseId, setCourseId] = useState('');

  const person = useQuery({
    queryKey: ['admin', 'person', studentId],
    queryFn: async () => ((await getDoc(doc(db, 'users', studentId))).data() ?? {}) as { name?: string; email?: string; phone?: string },
  });
  const courses = useQuery({
    queryKey: ['admin', 'person-courses', studentId],
    queryFn: async () => (await getDocs(query(collection(db, 'enrollments'), where('userId', '==', studentId)))).docs.map((d) => d.data() as { courseId: string; courseTitle?: string }),
  });
  const orders = useQuery({
    queryKey: ['admin', 'person-orders', studentId],
    queryFn: async () => (await getDocs(query(collection(db, 'orders'), where('userId', '==', studentId)))).docs.map((d) => ({ ...d.data(), id: d.id }) as { id: string; invoiceNo?: string; amount: number; status: string }),
  });

  const link = useMutation({ mutationFn: () => rpc<{ link: string }>('passwordLink', { userId: studentId }), onError: fail });
  const certify = useMutation({
    mutationFn: () => rpc('issueCertificate', { userId: studentId, courseId }),
    onSuccess: () => toast.success('Certificate issued'),
    onError: fail,
  });

  return (
    <div className="space-y-4">
      <Link to={panelPath('/students')} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> All students
      </Link>
      <PageHeader
        title={person.data?.name || person.data?.email || 'Student'}
        subtitle={[person.data?.email, person.data?.phone].filter(Boolean).join(' · ')}
        actions={
          <>
            <Button asChild variant="outline" className="h-11">
              <Link to={`${panelPath('/chat')}?room=dm:${studentId}:${me?.id}`}>Message</Link>
            </Button>
            <Button variant="outline" className="h-11" loading={link.isPending} onClick={() => link.mutate()}>Password link</Button>
            <Button className="h-11" disabled={!person.data?.email} onClick={() => setAdding(true)}>Enrol or bill</Button>
          </>
        }
      />
      {link.data && <CopyLink link={link.data.link} />}
      {adding && person.data && <AddStudentDialog existing={person.data} onClose={() => { setAdding(false); void courses.refetch(); void orders.refetch(); }} />}

      <StudentReport studentId={studentId} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-bold">Issue a certificate</h3>
          <div className="flex gap-2">
            <NativeSelect aria-label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">Choose a course…</option>
              {courses.data?.map((c) => <option key={c.courseId} value={c.courseId}>{c.courseTitle || c.courseId}</option>)}
            </NativeSelect>
            <Button className="h-11" disabled={!courseId} loading={certify.isPending} onClick={() => certify.mutate()}>Issue</Button>
          </div>
        </Card>
        <Card>
          <h3 className="mb-3 font-bold">Invoices</h3>
          {!orders.data?.length && <p className="text-sm text-muted-foreground">No orders. Students added without billing have none.</p>}
          <ul className="space-y-2 text-sm">
            {orders.data?.map((o) => (
              <li key={o.id} className="flex justify-between gap-3">
                <Link className="font-semibold text-primary hover:underline" to={panelPath(`/invoices/${o.id}`)}>{o.invoiceNo || o.id}</Link>
                <span>₹{o.amount} · {o.status === 'created' ? 'unpaid' : o.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
