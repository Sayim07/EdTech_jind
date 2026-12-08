import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  ListChecks,
  Pencil,
  PlayCircle,
  Headphones,
  Presentation,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
  LESSON_TYPE_LABEL,
} from 'cim-atoms';
import type { Lesson, LessonType, Section } from 'cim-atoms';
import {
  deleteLesson,
  deleteSection,
  getCurriculum,
  saveSection,
  swapOrder,
} from '@/lib/lms';
import { Card, EmptyState } from '@/components/ui/kit';
import LessonDialog from './LessonDialog';

const TYPE_ICON: Record<LessonType, typeof PlayCircle> = {
  video: PlayCircle,
  audio: Headphones,
  slides: Presentation,
  image: ImageIcon,
  pdf: FileText,
  assignment: ClipboardList,
  note: BookOpen,
  test: ListChecks,
};

type Pending =
  | { kind: 'section'; section: Section }
  | { kind: 'lesson'; lesson: Lesson }
  | null;

export default function CurriculumBuilder({ courseId }: { courseId: string }) {
  const qc = useQueryClient();
  const key = ['admin', 'curriculum', courseId];

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => getCurriculum(courseId),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['admin', 'courses'] });
    qc.invalidateQueries({ queryKey: ['admin', 'course', courseId] });
  };

  const [sectionDialog, setSectionDialog] = useState<{ id?: string; title: string } | null>(null);
  const [lessonDialog, setLessonDialog] = useState<{ sectionId: string; lesson?: Lesson } | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const sections = data?.sections ?? [];
  const lessons = data?.lessons ?? [];
  const nextSectionOrder = Math.max(0, ...sections.map((s) => s.order)) + 1;
  const nextLessonOrder = Math.max(0, ...lessons.map((l) => l.order)) + 1;

  const saveSectionMut = useMutation({
    mutationFn: (s: { id?: string; title: string }) =>
      saveSection(courseId, { ...s, order: s.id ? (sections.find((x) => x.id === s.id)?.order ?? 0) : nextSectionOrder }),
    onSuccess: () => {
      refresh();
      setSectionDialog(null);
    },
    onError: () => toast.error('Could not save the section'),
  });

  const move = useMutation({
    mutationFn: (args: Parameters<typeof swapOrder> extends [string, ...infer R] ? R : never) =>
      swapOrder(courseId, ...args),
    onSuccess: refresh,
    onError: () => toast.error('Could not reorder'),
  });

  const remove = useMutation({
    mutationFn: async (p: NonNullable<Pending>) => {
      if (p.kind === 'section') await deleteSection(courseId, p.section.id);
      else await deleteLesson(courseId, p.lesson.id);
    },
    onSuccess: () => {
      toast.success('Deleted');
      refresh();
    },
    onError: () => toast.error('Could not delete'),
  });

  const swapSection = (i: number, dir: -1 | 1) => {
    const a = sections[i];
    const b = sections[i + dir];
    if (a && b) move.mutate(['sections', { id: a.id, order: a.order }, { id: b.id, order: b.order }]);
  };

  const swapLesson = (list: Lesson[], i: number, dir: -1 | 1) => {
    const a = list[i];
    const b = list[i + dir];
    if (a && b) move.mutate(['lessons', { id: a.id, order: a.order }, { id: b.id, order: b.order }]);
  };

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Curriculum</h3>
          <p className="text-sm text-muted-foreground">
            Group lessons into sections. Students see them in this order.
          </p>
        </div>
        <Button className="h-10 font-semibold" onClick={() => setSectionDialog({ title: '' })}>
          <Plus /> Add section
        </Button>
      </div>

      {isLoading && <Skeleton className="h-40 w-full" />}

      {!isLoading && sections.length === 0 && (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" />}
          title="No sections yet"
          text="Add a section such as “Mechanics”, then add video lectures, PDFs and assignments to it."
        />
      )}

      <div className="space-y-5">
        {sections.map((section, si) => {
          const list = lessons.filter((l) => l.sectionId === section.id);
          return (
            <section key={section.id} className="rounded-lg border border-border">
              <header className="flex items-center gap-2 bg-muted/50 px-3 py-2.5 sm:px-4">
                <h4 className="min-w-0 flex-1 truncate font-semibold">{section.title}</h4>
                <Badge variant="outline">{list.length} lessons</Badge>
                <div className="flex">
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move section up" disabled={si === 0} onClick={() => swapSection(si, -1)}>
                    <ChevronUp />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move section down" disabled={si === sections.length - 1} onClick={() => swapSection(si, 1)}>
                    <ChevronDown />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Rename section" onClick={() => setSectionDialog({ id: section.id, title: section.title })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0 text-destructive" aria-label="Delete section" onClick={() => setPending({ kind: 'section', section })}>
                    <Trash2 />
                  </Button>
                </div>
              </header>

              <ul className="divide-y divide-border">
                {list.map((lesson, li) => {
                  const Icon = TYPE_ICON[lesson.type];
                  return (
                    <li key={lesson.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{lesson.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {LESSON_TYPE_LABEL[lesson.type]}
                          {lesson.durationMin ? ` · ${lesson.durationMin} min` : ''}
                        </p>
                      </div>
                      {lesson.isFreePreview && <Badge variant="success" className="hidden sm:inline-flex">Free preview</Badge>}
                      <div className="flex">
                        <Button variant="ghost" className="size-9 p-0" aria-label="Move lesson up" disabled={li === 0} onClick={() => swapLesson(list, li, -1)}>
                          <ChevronUp />
                        </Button>
                        <Button variant="ghost" className="size-9 p-0" aria-label="Move lesson down" disabled={li === list.length - 1} onClick={() => swapLesson(list, li, 1)}>
                          <ChevronDown />
                        </Button>
                        <Button variant="ghost" className="size-9 p-0" aria-label="Edit lesson" onClick={() => setLessonDialog({ sectionId: section.id, lesson })}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" className="size-9 p-0 text-destructive" aria-label="Delete lesson" onClick={() => setPending({ kind: 'lesson', lesson })}>
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-border p-3">
                <Button variant="outline" className="h-10 w-full sm:w-auto" onClick={() => setLessonDialog({ sectionId: section.id })}>
                  <Plus /> Add lesson
                </Button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Section name */}
      <Dialog open={!!sectionDialog} onOpenChange={(o) => !o && setSectionDialog(null)}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle>{sectionDialog?.id ? 'Rename section' : 'New section'}</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            className="h-11"
            placeholder="e.g. Kinematics"
            value={sectionDialog?.title ?? ''}
            onChange={(e) => setSectionDialog((s) => (s ? { ...s, title: e.target.value } : s))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && sectionDialog?.title.trim()) saveSectionMut.mutate({ ...sectionDialog, title: sectionDialog.title.trim() });
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionDialog(null)}>
              Cancel
            </Button>
            <Button
              loading={saveSectionMut.isPending}
              disabled={!sectionDialog?.title.trim()}
              onClick={() => sectionDialog && saveSectionMut.mutate({ ...sectionDialog, title: sectionDialog.title.trim() })}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LessonDialog
        courseId={courseId}
        sections={sections}
        open={!!lessonDialog}
        sectionId={lessonDialog?.sectionId}
        lesson={lessonDialog?.lesson}
        content={lessonDialog?.lesson ? data?.contents[lessonDialog.lesson.id] : undefined}
        nextOrder={nextLessonOrder}
        onOpenChange={(o) => !o && setLessonDialog(null)}
        onSaved={() => {
          setLessonDialog(null);
          refresh();
        }}
      />

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {pending?.kind === 'section' ? `section “${pending.section.title}”` : `lesson “${pending?.lesson.title}”`}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === 'section'
                ? 'All lessons inside this section are deleted too. '
                : ''}
              Students will no longer see it. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) remove.mutate(pending);
                setPending(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
