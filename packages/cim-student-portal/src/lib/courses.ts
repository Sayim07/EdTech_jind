import type {
  Course,
  CourseProgress,
  Enrollment,
  Lesson,
  LessonContent,
  Section,
  Submission,
} from 'cim-atoms';
import { getDb } from '@/backend/db';
import { getStorage } from '@/backend/storage';

const safeName = (name: string) =>
  name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'file';

// ---------------------------------------------------------------- courses

export async function listPublishedCourses(): Promise<Course[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(
    query(collection(database, 'courses'), where('status', '==', 'published')),
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Course, 'id'>), id: d.id }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getCourse(courseId: string): Promise<Course | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'courses', courseId));
  return snap.exists()
    ? ({ ...(snap.data() as Omit<Course, 'id'>), id: snap.id } as Course)
    : null;
}

export interface Outline {
  sections: Section[];
  lessons: Lesson[];
}

/** Public outline: titles and lesson types only. Video ids and files live in the gated content docs. */
export async function getOutline(courseId: string): Promise<Outline> {
  const { database, collection, getDocs } = await getDb();
  const [sec, les] = await Promise.all([
    getDocs(collection(database, 'courses', courseId, 'sections')),
    getDocs(collection(database, 'courses', courseId, 'lessons')),
  ]);
  return {
    sections: sec.docs
      .map((d) => ({ ...(d.data() as Omit<Section, 'id'>), id: d.id }))
      .sort((a, b) => a.order - b.order),
    lessons: les.docs
      .map((d) => ({ ...(d.data() as Omit<Lesson, 'id'>), id: d.id }))
      .sort((a, b) => a.order - b.order),
  };
}

/** Lessons in the order a student walks through them. */
export function orderedLessons(outline: Outline): Lesson[] {
  return outline.sections.flatMap((s) => outline.lessons.filter((l) => l.sectionId === s.id));
}

export async function getLessonContent(
  courseId: string,
  lessonId: string,
): Promise<LessonContent | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'courses', courseId, 'content', lessonId));
  return snap.exists() ? (snap.data() as LessonContent) : null;
}

// ------------------------------------------------------------ enrollment

export async function getEnrollment(userId: string, courseId: string): Promise<Enrollment | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'enrollments', `${userId}_${courseId}`));
  if (!snap.exists()) return null;
  const found = { ...(snap.data() as Omit<Enrollment, 'id'>), id: snap.id } as Enrollment;
  return found.expiresAt && found.expiresAt < Date.now() ? null : found;
}

export async function listMyEnrollments(userId: string): Promise<Enrollment[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'enrollments'), where('userId', '==', userId)));
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Enrollment, 'id'>), id: d.id }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function enrollFree(
  user: { id: string; name?: string; email: string },
  course: Course,
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await setDoc(doc(database, 'enrollments', `${user.id}_${course.id}`), {
    userId: user.id,
    ...(user.name ? { userName: user.name } : {}),
    userEmail: user.email,
    courseId: course.id,
    courseTitle: course.title,
    source: 'free',
    createdAt: Date.now(),
  });
}

// -------------------------------------------------------------- progress

export async function getProgress(userId: string, courseId: string): Promise<CourseProgress | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'progress', `${userId}_${courseId}`));
  return snap.exists() ? (snap.data() as CourseProgress) : null;
}

/** Nested maps are merged, so concurrent lessons never overwrite each other. */
export async function saveProgress(
  userId: string,
  courseId: string,
  patch: {
    completed?: Record<string, boolean>;
    positions?: Record<string, number>;
    lastLessonId?: string;
  },
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await setDoc(
    doc(database, 'progress', `${userId}_${courseId}`),
    { ...patch, userId, courseId, updatedAt: Date.now() },
    { merge: true },
  );
}

// ----------------------------------------------------------- submissions

export async function getSubmission(userId: string, lessonId: string): Promise<Submission | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'submissions', `${userId}_${lessonId}`));
  return snap.exists() ? ({ ...(snap.data() as Omit<Submission, 'id'>), id: snap.id } as Submission) : null;
}

export async function submitAssignment(args: {
  user: { id: string; name?: string; email: string };
  course: Course;
  lesson: Lesson;
  maxMarks?: number;
  file: File;
  note?: string;
}): Promise<void> {
  const { user, course, lesson, file, note, maxMarks } = args;
  const { storage, ref, uploadBytes } = await getStorage();
  const path = `submissions/${user.id}/${lesson.id}/${Date.now()}-${safeName(file.name)}`;
  await uploadBytes(ref(storage, path), file, { contentType: file.type || undefined });

  const { database, doc, setDoc } = await getDb();
  await setDoc(doc(database, 'submissions', `${user.id}_${lesson.id}`), {
    userId: user.id,
    ...(user.name ? { userName: user.name } : {}),
    userEmail: user.email,
    courseId: course.id,
    courseTitle: course.title,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    filePath: path,
    fileName: file.name,
    ...(note ? { note } : {}),
    ...(maxMarks ? { maxMarks } : {}),
    status: 'submitted',
    submittedAt: Date.now(),
  });
}

// ----------------------------------------------------------------- files

export async function downloadUrl(path: string): Promise<string> {
  const { storage, ref, getDownloadURL } = await getStorage();
  return getDownloadURL(ref(storage, path));
}

/** Raw PDF bytes, fetched with the student's own login so storage rules apply. */
export async function pdfBytes(path: string): Promise<ArrayBuffer> {
  const { storage, ref, getBytes } = await getStorage();
  return getBytes(ref(storage, path));
}
