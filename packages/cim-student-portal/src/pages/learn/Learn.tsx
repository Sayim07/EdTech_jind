import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { Badge, Button, CimLoader, Progress, Skeleton, LESSON_TYPE_LABEL } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import {
  percentComplete,
  useCourse,
  useEnrollment,
  useLessonContent,
  useOutline,
  useProgress,
  useSaveProgress,
} from '@/hooks/courses';
import { orderedLessons } from '@/lib/courses';
import CurriculumList from '@/components/Course/CurriculumList';
import YouTubePlayer from '@/components/Course/YouTubePlayer';
import SecurePdfViewer from '@/components/Course/SecurePdfViewer';
import AssignmentLesson from '@/components/Course/AssignmentLesson';
import TestLesson from '@/components/Course/TestLesson';
import { AudioLesson, ImageLesson, SlidesLesson } from '@/components/Course/MediaLessons';
import LessonExtras from '@/components/Course/LessonExtras';
import Certificates from '@/components/Course/Certificates';

export default function Learn() {
  const { courseId, lessonId } = useParams();
  const user = useAuthStore((s) => s.user)!;

  const course = useCourse(courseId);
  const outline = useOutline(courseId);
  const enrollment = useEnrollment(courseId);
  const progress = useProgress(courseId);
  const save = useSaveProgress(courseId!);

  const lessons = useMemo(() => (outline.data ? orderedLessons(outline.data) : []), [outline.data]);
  const enrolled = !!enrollment.data;
  const modules = enrollment.data?.modules;
  const canOpen = (l: { isFreePreview: boolean; sectionId: string }) => l.isFreePreview || (enrolled && (!modules || modules.includes(l.sectionId)));

  const current = lessons.find((l) => l.id === lessonId);
  const index = current ? lessons.indexOf(current) : -1;
  const accessible = current ? canOpen(current) : false;

  const content = useLessonContent(courseId, current?.id, accessible);
  const completed = progress.data?.completed ?? {};
  const percent = percentComplete(completed, lessons.length);

  const watermark = `${user.name ?? ''} ${user.email}`.trim();

  if (course.isLoading || outline.isLoading || enrollment.isLoading) return <CimLoader fullPage />;

  if (!course.data) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Course not found</h1>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/courses">Browse courses</Link>
        </Button>
      </div>
    );
  }

  // /learn/:courseId with no lesson: continue where the student left off
  if (!lessonId) {
    const resume = lessons.find((l) => l.id === progress.data?.lastLessonId && canOpen(l));
    const firstOpen = resume ?? lessons.find(canOpen);
    if (firstOpen) return <Navigate to={`/student/learn/${courseId}/${firstOpen.id}`} replace />;
    return <Navigate to={`/courses/${courseId}`} replace />;
  }

  if (!current) return <Navigate to={`/student/learn/${courseId}`} replace />;

  const setDone = (done: boolean) =>
    save.mutate({ completed: { [current.id]: done }, lastLessonId: current.id });

  const prev = index > 0 ? lessons[index - 1] : undefined;
  const next = index < lessons.length - 1 ? lessons[index + 1] : undefined;
  const isDone = !!completed[current.id];

  return (
    <div className="mx-auto w-full max-w-[90rem] px-4 py-4 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/courses/${courseId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> {course.data.title}
          </Link>
        </div>
        {enrolled && (
          <div className="flex w-full max-w-xs items-center gap-3">
            <Progress value={percent} label="Course progress" />
            <span className="shrink-0 text-sm font-medium tabular-nums">{percent}%</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <main className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">{current.title}</h1>
            <Badge variant="secondary">{LESSON_TYPE_LABEL[current.type]}</Badge>
          </div>

          {!accessible && (
            <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
              <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
              <h2 className="mt-3 font-semibold">This lesson is locked</h2>
              <p className="mt-1 text-sm text-muted-foreground">Enrol in the course to watch, read and submit its lessons.</p>
              <Button asChild className="mt-5 h-11 px-6">
                <Link to={`/courses/${courseId}`}>View course</Link>
              </Button>
            </div>
          )}

          {accessible && content.isLoading && <Skeleton className="aspect-video w-full" />}

          {accessible && content.isError && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              You do not have access to this lesson’s content.
            </p>
          )}

          {accessible && content.data && (
            <>
              {current.type === 'video' && content.data.youtubeId && (
                <YouTubePlayer
                  key={current.id}
                  videoId={content.data.youtubeId}
                  startAt={progress.data?.positions?.[current.id] ?? 0}
                  watermark={watermark}
                  onProgress={(s) =>
                    enrolled && save.mutate({ positions: { [current.id]: Math.floor(s) }, lastLessonId: current.id })
                  }
                  onEnded={() => enrolled && setDone(true)}
                />
              )}

              {current.type === 'audio' && content.data.filePath && (
                <AudioLesson
                  key={current.id}
                  path={content.data.filePath}
                  startAt={progress.data?.positions?.[current.id] ?? 0}
                  onProgress={(s) => enrolled && save.mutate({ positions: { [current.id]: Math.floor(s) }, lastLessonId: current.id })}
                  onEnded={() => enrolled && setDone(true)}
                />
              )}

              {current.type === 'slides' && content.data.pdfPath && <SecurePdfViewer key={current.id} path={content.data.pdfPath} watermark={user.email} />}
              {current.type === 'slides' && !content.data.pdfPath && content.data.filePath && <SlidesLesson key={current.id} path={content.data.filePath} watermark={user.email} />}

              {current.type === 'image' && content.data.filePath && <ImageLesson key={current.id} path={content.data.filePath} title={current.title} watermark={user.email} />}

              {current.type === 'pdf' && content.data.pdfPath && (
                <SecurePdfViewer key={current.id} path={content.data.pdfPath} watermark={user.email} />
              )}

              {current.type === 'assignment' && (
                <AssignmentLesson
                  key={current.id}
                  course={course.data}
                  lesson={current}
                  content={content.data}
                  onSubmitted={() => enrolled && setDone(true)}
                />
              )}

              {current.type === 'test' && content.data.seriesId && content.data.testId && (
                <TestLesson key={current.id} courseId={courseId!} seriesId={content.data.seriesId} testId={content.data.testId} />
              )}

              {current.type === 'note' && (
                <article className="whitespace-pre-wrap rounded-lg border border-border bg-card p-5 leading-relaxed sm:p-6">
                  {content.data.noteText}
                </article>
              )}
            </>
          )}

          {accessible && enrolled && (
            <LessonExtras
              key={current.id}
              courseId={courseId!}
              courseTitle={course.data.title}
              lessonId={current.id}
              lessonTitle={current.title}
            />
          )}

          {accessible && enrolled && <Certificates courseId={courseId!} done={lessons.filter((x) => completed[x.id]).length} />}

          {/* Lesson controls */}
          {accessible && (
            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button variant="outline" className="h-11" disabled={!prev || !canOpen(prev)} asChild={!!prev && canOpen(prev)}>
                {prev && canOpen(prev) ? (
                  <Link to={`/student/learn/${courseId}/${prev.id}`}>
                    <ArrowLeft /> Previous
                  </Link>
                ) : (
                  <span>
                    <ArrowLeft /> Previous
                  </span>
                )}
              </Button>

              {enrolled && current.type !== 'assignment' && current.type !== 'test' && (
                <Button
                  variant={isDone ? 'secondary' : 'outline'}
                  className="h-11"
                  loading={save.isPending}
                  onClick={() => setDone(!isDone)}
                  aria-pressed={isDone}
                >
                  <CheckCircle2 className={isDone ? 'text-success' : undefined} />
                  {isDone ? 'Completed' : 'Mark as complete'}
                </Button>
              )}

              <div className="flex-1" />

              {next && (
                <Button className="h-11 px-5 font-semibold" disabled={!canOpen(next)} asChild={canOpen(next)}>
                  {canOpen(next) ? (
                    <Link to={`/student/learn/${courseId}/${next.id}`}>
                      Next <ArrowRight />
                    </Link>
                  ) : (
                    <span>
                      Next <ArrowRight />
                    </span>
                  )}
                </Button>
              )}
            </div>
          )}
        </main>

        <aside aria-label="Course content" className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <h2 className="mb-3 text-lg font-bold">Course content</h2>
          <CurriculumList
            courseId={courseId!}
            sections={outline.data?.sections ?? []}
            lessons={outline.data?.lessons ?? []}
            completed={completed}
            currentId={current.id}
            canOpen={canOpen}
          />
        </aside>
      </div>
    </div>
  );
}
