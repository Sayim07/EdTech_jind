import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AddStudentDialog from './school/AddStudentDialog';
import AccountControls from '@/components/AccountControls';
import { panelPath } from '@/lib/panel';
import { Search, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from 'cim-atoms';
import {
  enrollStudent,
  listCourses,
  listStudents,
  unenrollStudent,
  type StudentRow,
} from '@/lib/lms';
import { EmptyState, NativeSelect, PageHeader, formatDate } from '@/components/ui/kit';

export default function Students() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<StudentRow | null>(null);
  const [courseId, setCourseId] = useState('');
  const [adding, setAdding] = useState(false);

  const students = useQuery({ queryKey: ['admin', 'students'], queryFn: listStudents });
  const courses = useQuery({ queryKey: ['admin', 'courses'], queryFn: listCourses });

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] });

  const enroll = useMutation({
    mutationFn: async () => {
      const course = courses.data?.find((c) => c.id === courseId);
      if (!target || !course) throw new Error('Pick a course');
      await enrollStudent(target, course);
    },
    onSuccess: () => {
      toast.success('Student enrolled');
      setTarget(null);
      refresh();
    },
    onError: () => toast.error('Could not enrol the student'),
  });

  const unenroll = useMutation({
    mutationFn: (id: string) => unenrollStudent(id),
    onSuccess: () => {
      toast.success('Enrollment removed');
      refresh();
    },
    onError: () => toast.error('Could not remove the enrollment'),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (students.data ?? []).filter(
      (s) => !q || (s.name ?? '').toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q),
    );
  }, [students.data, search]);

  const openEnroll = (s: StudentRow) => {
    const already = new Set(s.enrollments.map((e) => e.courseId));
    const first = courses.data?.find((c) => !already.has(c.id));
    setCourseId(first?.id ?? '');
    setTarget(s);
  };

  const availableCourses = target
    ? (courses.data ?? []).filter((c) => !target.enrollments.some((e) => e.courseId === c.id))
    : [];

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle="Online sign-ups and students you add yourself, with the courses they are in."
        actions={
          <Button className="h-11" onClick={() => setAdding(true)}>
            <UserPlus /> Add student
          </Button>
        }
      />
      {adding && <AddStudentDialog onClose={() => setAdding(false)} />}

      <label className="relative mb-4 block max-w-md">
        <span className="sr-only">Search students</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email"
          className="h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      {students.isLoading && <Skeleton className="h-64 w-full" />}
      {students.isError && <p role="alert" className="text-sm text-destructive">Could not load students.</p>}

      {!students.isLoading && rows.length === 0 && (
        <EmptyState icon={<Users className="h-10 w-10" />} title="No students found" text="People appear here after they sign up, or when you add them." />
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-primary">
                  {(s.name || s.email || '?').charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {s.name || 'No name'}{' '}
                    {s.role && !['student', 'user'].includes(s.role) && (
                      <Badge variant="default" className="ml-1 capitalize">{s.role}</Badge>
                    )}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {s.email} · joined {formatDate(s.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                {s.enrollments.length === 0 && <span className="text-xs text-muted-foreground">Not enrolled</span>}
                {s.enrollments.map((e) => (
                  <Badge key={e.id} variant="secondary" className="gap-1 pr-1">
                    {e.courseTitle || e.courseId}
                    <button
                      type="button"
                      aria-label={`Remove ${e.courseTitle || 'course'}`}
                      onClick={() => unenroll.mutate(e.id)}
                      className="rounded-full p-0.5 hover:bg-black/10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                <Button asChild variant="ghost" size="sm" className="h-9">
                  <Link to={panelPath(`/students/${s.id}`)}>Open</Link>
                </Button>
                <Button variant="outline" size="sm" className="h-9" onClick={() => openEnroll(s)}>
                  <UserPlus /> Enrol
                </Button>
                <AccountControls userId={s.id} name={s.name || s.email || 'this person'} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enrol {target?.name || target?.email}</DialogTitle>
            <DialogDescription>Gives the student access to every lesson in the course, including paid ones.</DialogDescription>
          </DialogHeader>

          {availableCourses.length === 0 ? (
            <p className="text-sm text-muted-foreground">There are no other courses to enrol this student in.</p>
          ) : (
            <NativeSelect value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">
              {availableCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} {c.status !== 'published' ? '(draft)' : ''}
                </option>
              ))}
            </NativeSelect>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button loading={enroll.isPending} disabled={!courseId || availableCourses.length === 0} onClick={() => enroll.mutate()}>
              Enrol student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
