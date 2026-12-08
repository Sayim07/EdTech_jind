import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Skeleton,
} from 'cim-atoms';
import type { Course } from 'cim-atoms';
import { deleteCourse, listCourses } from '@/lib/lms';
import { EmptyState, PageHeader, formatDate, inr } from '@/components/ui/kit';
import { panelPath } from '@/lib/panel';
import { useMine } from '@/lib/mine';

export default function Courses() {
  const qc = useQueryClient();
  const mine = useMine();
  const { data: all = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'courses'],
    queryFn: listCourses,
  });
  const courses = mine(all);
  const [toDelete, setToDelete] = useState<Course | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => deleteCourse(id),
    onSuccess: () => {
      toast.success('Course deleted');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: () => toast.error('Could not delete the course'),
  });

  return (
    <div>
      <PageHeader
        title="Courses"
        subtitle="Build courses with video lectures, PDFs and assignments."
        actions={
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <Link to={panelPath('/courses/new')}>
              <Plus /> Create course
            </Link>
          </Button>
        }
      />

      {isError && <p role="alert" className="text-sm text-destructive">Could not load courses.</p>}

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      )}

      {!isLoading && courses.length === 0 && (
        <EmptyState
          icon={<BookOpen className="h-10 w-10" />}
          title="No courses yet"
          text="Create your first course, then add sections and lessons to it."
          action={
            <Button asChild className="h-11 px-6 font-semibold">
              <Link to={panelPath('/courses/new')}>Create course</Link>
            </Button>
          }
        />
      )}

      {courses.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => (
            <li key={c.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative h-32 bg-primary text-primary-foreground">
                {c.coverUrl ? (
                  <img src={c.coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-end p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gold">{c.category}</p>
                  </div>
                )}
                <Badge
                  variant={c.status === 'published' ? 'success' : 'warning'}
                  className="absolute right-3 top-3 bg-card"
                >
                  {c.status === 'published' ? 'Live' : 'Draft'}
                </Badge>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-bold leading-snug">{c.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.category} · {c.level} · {c.language}
                </p>

                <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-md bg-muted/60 py-2">
                    <dt className="text-muted-foreground">Lessons</dt>
                    <dd className="text-base font-bold">{c.lessonCount ?? 0}</dd>
                  </div>
                  <div className="rounded-md bg-muted/60 py-2">
                    <dt className="text-muted-foreground">Price</dt>
                    <dd className="text-base font-bold">{c.price > 0 ? inr(c.price) : 'Free'}</dd>
                  </div>
                  <div className="rounded-md bg-muted/60 py-2">
                    <dt className="text-muted-foreground">Updated</dt>
                    <dd className="text-xs font-semibold leading-6">{formatDate(c.updatedAt)}</dd>
                  </div>
                </dl>

                <div className="mt-auto flex gap-2 pt-4">
                  <Button asChild className="h-10 flex-1 font-semibold">
                    <Link to={`${panelPath()}/courses/${c.id}`}>
                      <Pencil /> Edit
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-10 w-10 p-0 text-destructive"
                    aria-label={`Delete ${c.title}`}
                    onClick={() => setToDelete(c)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the course, its sections and lessons. Student enrollments and uploaded files are kept.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) remove.mutate(toDelete.id);
                setToDelete(null);
              }}
            >
              Delete course
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
