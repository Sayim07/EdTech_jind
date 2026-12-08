import { Headphones, Image as ImageIcon, Presentation } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BookOpen, CheckCircle2, ClipboardList, FileText, ListChecks, Lock, PlayCircle } from 'lucide-react';
import { Badge, cn } from 'cim-atoms';
import type { Lesson, LessonType, Section } from 'cim-atoms';

const ICON: Record<LessonType, typeof PlayCircle> = {
  video: PlayCircle,
  audio: Headphones,
  slides: Presentation,
  image: ImageIcon,
  pdf: FileText,
  assignment: ClipboardList,
  note: BookOpen,
  test: ListChecks,
};

interface Props {
  courseId: string;
  sections: Section[];
  lessons: Lesson[];
  completed?: Record<string, boolean>;
  currentId?: string;
  /** Can the student open this lesson? */
  canOpen: (lesson: Lesson) => boolean;
  /** Link every lesson to the course page instead of the player (used before enrolling) */
  previewMode?: boolean;
  /** Price or buy button of a module */
  moduleAction?: (section: Section) => ReactNode;
}

export default function CurriculumList({
  courseId,
  sections,
  lessons,
  completed = {},
  currentId,
  canOpen,
  previewMode,
  moduleAction,
}: Props) {
  return (
    <div className="space-y-3">
      {sections.map((section, index) => {
        const list = lessons.filter((l) => l.sectionId === section.id);
        const done = list.filter((l) => completed[l.id]).length;
        return (
          <Fragment key={section.id}>
          {section.group && section.group !== sections[index - 1]?.group && (
            <p className="pt-3 text-xs font-bold uppercase tracking-widest text-primary">{section.group}</p>
          )}
          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 bg-muted/50 px-4 py-3">
              <h3 className="font-semibold">{section.title}</h3>
              <span className="shrink-0 text-xs text-muted-foreground">
                {previewMode ? `${list.length} lessons` : `${done}/${list.length}`}
              </span>
              {moduleAction?.(section)}
            </header>
            <ul className="divide-y divide-border">
              {list.map((lesson) => {
                const Icon = ICON[lesson.type];
                const open = canOpen(lesson);
                const isCurrent = lesson.id === currentId;
                const inner = (
                  <>
                    <span className="shrink-0">
                      {completed[lesson.id] ? (
                        <CheckCircle2 className="h-5 w-5 text-success" aria-label="Completed" />
                      ) : open ? (
                        <Icon className="h-5 w-5 text-primary" />
                      ) : (
                        <Lock className="h-5 w-5 text-muted-foreground" aria-label="Locked" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm', isCurrent && 'font-semibold')}>{lesson.title}</span>
                      {lesson.durationMin ? (
                        <span className="block text-xs text-muted-foreground">{lesson.durationMin} min</span>
                      ) : null}
                    </span>
                    {lesson.isFreePreview && !previewMode && <Badge variant="success">Free</Badge>}
                    {lesson.isFreePreview && previewMode && <Badge variant="success">Free preview</Badge>}
                  </>
                );

                const base = 'flex min-h-12 items-center gap-3 px-4 py-2.5';
                return (
                  <li key={lesson.id}>
                    {open ? (
                      <Link
                        to={`/student/learn/${courseId}/${lesson.id}`}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={cn(base, 'hover:bg-muted/60', isCurrent && 'bg-secondary')}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <div className={cn(base, 'opacity-70')} title="Enrol to unlock">
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          </Fragment>
        );
      })}
    </div>
  );
}
