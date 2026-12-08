import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth';
import {
  enrollFree,
  getCourse,
  getEnrollment,
  getLessonContent,
  getOutline,
  getProgress,
  getSubmission,
  listMyEnrollments,
  listPublishedCourses,
  saveProgress,
} from '@/lib/courses';
import type { Course } from 'cim-atoms';

export function usePublishedCourses() {
  return useQuery({ queryKey: ['courses', 'published'], queryFn: listPublishedCourses });
}

export function useCourse(courseId?: string) {
  return useQuery({
    queryKey: ['course', courseId],
    queryFn: () => getCourse(courseId!),
    enabled: !!courseId,
  });
}

export function useOutline(courseId?: string) {
  return useQuery({
    queryKey: ['outline', courseId],
    queryFn: () => getOutline(courseId!),
    enabled: !!courseId,
  });
}

export function useEnrollment(courseId?: string) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['enrollment', user?.id, courseId],
    queryFn: () => getEnrollment(user!.id, courseId!),
    enabled: !!user && !!courseId,
  });
}

export function useMyEnrollments() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['enrollments', user?.id],
    queryFn: () => listMyEnrollments(user!.id),
    enabled: !!user,
  });
}

export function useEnrollFree(course?: Course) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!user || !course) throw new Error('Not ready');
      await enrollFree(user, course);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enrollment'] });
      qc.invalidateQueries({ queryKey: ['enrollments'] });
    },
  });
}

export function useProgress(courseId?: string) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['progress', user?.id, courseId],
    queryFn: () => getProgress(user!.id, courseId!),
    enabled: !!user && !!courseId,
  });
}

export function useSaveProgress(courseId: string) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Parameters<typeof saveProgress>[2]) => saveProgress(user!.id, courseId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['progress', user?.id, courseId] }),
  });
}

export function useLessonContent(courseId?: string, lessonId?: string, enabled = true) {
  return useQuery({
    queryKey: ['content', courseId, lessonId],
    queryFn: () => getLessonContent(courseId!, lessonId!),
    enabled: !!courseId && !!lessonId && enabled,
    retry: false,
  });
}

export function useSubmission(lessonId?: string) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['submission', user?.id, lessonId],
    queryFn: () => getSubmission(user!.id, lessonId!),
    enabled: !!user && !!lessonId,
  });
}

/** Percentage of a course's lessons the student has completed. */
export function percentComplete(
  completed: Record<string, boolean> | undefined,
  lessonCount: number,
): number {
  if (!lessonCount) return 0;
  const done = Object.values(completed ?? {}).filter(Boolean).length;
  return Math.min(100, Math.round((done / lessonCount) * 100));
}
