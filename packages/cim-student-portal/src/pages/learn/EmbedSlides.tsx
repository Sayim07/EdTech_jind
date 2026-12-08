import { useParams } from 'react-router';
import { CimLoader } from 'cim-atoms';
import { SlidesLesson } from '@/components/Course/MediaLessons';
import { useLessonContent } from '@/hooks/courses';
import { useAuthStore } from '@/store/auth';

/** Only the slide viewer, with no site around it: the phone app shows this inside its own screen. */
export default function EmbedSlides() {
  const { courseId, lessonId } = useParams();
  const user = useAuthStore((s) => s.user)!;
  const content = useLessonContent(courseId, lessonId);

  if (content.isLoading) return <CimLoader fullPage />;
  return (
    <main className="min-h-dvh p-3">
      {content.data?.filePath ? (
        <SlidesLesson path={content.data.filePath} watermark={user.email} />
      ) : (
        <p role="alert" className="p-6 text-center text-sm">These slides are not available to you.</p>
      )}
    </main>
  );
}
