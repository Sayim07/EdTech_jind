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

export default function CurriculumBuilder({ courseId, price = 0 }: { courseId: string; price?: number }) {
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

  const [sectionDialog, setSectionDialog] = useState<{ id?: string; title: string; price: string; group: string } | null>(null);
  const saveDialog = () =>
    sectionDialog?.title.trim() &&
    saveSectionMut.mutate({
      id: sectionDialog.id,
      title: sectionDialog.title.trim(),
      price: Math.max(0, Math.round(Number(sectionDialog.price) || 0)),
      group: sectionDialog.group.trim(),
    });
  const [lessonDialog, setLessonDialog] = useState<{ sectionId: string; lesson?: Lesson } | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const sections = data?.sections ?? [];
  const lessons = data?.lessons ?? [];
  const priced = sections.filter((s) => (s.price ?? 0) > 0);
  const oneByOne = priced.reduce((sum, s) => sum + s.price!, 0);
  const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const nextSectionOrder = Math.max(0, ...sections.map((s) => s.order)) + 1;
  const nextLessonOrder = Math.max(0, ...lessons.map((l) => l.order)) + 1;

  const saveSectionMut = useMutation({
    mutationFn: (s: { id?: string; title: string; price: number; group: string }) =>
      saveSection(courseId, { ...s, order: s.id ? (sections.find((x) => x.id === s.id)?.order ?? 0) : nextSectionOrder }),
    onSuccess: () => {
      refresh();
      setSectionDialog(null);
    },
    onError: () => toast.error('Could not save the module'),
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
            Group lessons into modules. A module with a price can be bought on its own.
          </p>
          {priced.length > 0 && (
            <p className="mt-1 text-sm font-semibold">
              {price === 0
                ? 'The course is free, so modules are not sold. Set a full course price to start selling.'
                : priced.length < sections.length
                  ? `${priced.length} of ${sections.length} modules have a price. Price all of them to show students what the full course saves.`
                  : oneByOne > price
                    ? `One by one ${inr(oneByOne)}, full course ${inr(price)}: students see a saving of ${inr(oneByOne - price)}.`
                    : `One by one ${inr(oneByOne)}, full course ${inr(price)}: no discount. Set the full course price below ${inr(oneByOne)}.`}
            </p>
          )}
        </div>
        <Button className="h-10 font-semibold" onClick={() => setSectionDialog({ title: '', price: '', group: '' })}>
          <Plus /> Add module
        </Button>
      </div>

      {isLoading && <Skeleton className="h-40 w-full" />}

      {!isLoading && sections.length === 0 && (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" />}
          title="No modules yet"
          text="Add a module, then add video lectures, slides, audio and assignments to it."
        />
      )}

      <div className="space-y-5">
        {sections.map((section, si) => {
          const list = lessons.filter((l) => l.sectionId === section.id);
          return (
            <section key={section.id} className="rounded-lg border border-border">
              <header className="flex items-center gap-2 bg-muted/50 px-3 py-2.5 sm:px-4">
                <h4 className="min-w-0 flex-1 truncate font-semibold">{section.title}</h4>
                {(section.price ?? 0) > 0 && <Badge variant="success">₹{section.price!.toLocaleString('en-IN')}</Badge>}
                <Badge variant="outline">{list.length} lessons</Badge>
                <div className="flex">
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move module up" disabled={si === 0} onClick={() => swapSection(si, -1)}>
                    <ChevronUp />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move module down" disabled={si === sections.length - 1} onClick={() => swapSection(si, 1)}>
                    <ChevronDown />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Edit module" onClick={() => setSectionDialog({ id: section.id, title: section.title, price: section.price ? String(section.price) : '', group: section.group ?? '' })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0 text-destructive" aria-label="Delete module" onClick={() => setPending({ kind: 'section', section })}>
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

      {/* Module name, price and heading */}
      <Dialog open={!!sectionDialog} onOpenChange={(o) => !o && setSectionDialog(null)}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle>{sectionDialog?.id ? 'Edit module' : 'New module'}</DialogTitle>
          </DialogHeader>
          {(
            [
              ['title', 'Module name', 'e.g. Fire and the First Kitchens', 'text'],
              ['price', 'Price in rupees (leave empty if not sold on its own)', 'e.g. 499', 'number'],
              ['group', 'Heading above it (optional)', 'e.g. Origin of Food', 'text'],
            ] as const
          ).map(([field, label, placeholder, type]) => (
            <label key={field} className="block text-sm font-medium">
              {label}
              <Input
                className="mt-1 h-11"
                type={type}
                min={0}
                placeholder={placeholder}
                value={sectionDialog?.[field] ?? ''}
                onChange={(e) => setSectionDialog((s) => (s ? { ...s, [field]: e.target.value } : s))}
                onKeyDown={(e) => e.key === 'Enter' && saveDialog()}
              />
            </label>
          ))}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionDialog(null)}>
              Cancel
            </Button>
            <Button
              loading={saveSectionMut.isPending}
              disabled={!sectionDialog?.title.trim()}
              onClick={saveDialog}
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
              Delete {pending?.kind === 'section' ? `module “${pending.section.title}”` : `lesson “${pending?.lesson.title}”`}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === 'section'
                ? 'All lessons inside this module are deleted too. '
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
