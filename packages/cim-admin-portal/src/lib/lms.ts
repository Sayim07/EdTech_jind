import type {
  Course,
  Enrollment,
  Lesson,
  LessonContent,
  LessonType,
  LessonTypeCounts,
  Section,
  Submission,
} from 'cim-atoms';
import { getDb } from '@/backend/db';
import { getStorage } from '@/backend/storage';

/** Firestore rejects `undefined`, so drop it before writing. */
function clean<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as T;
}

const safeName = (name: string) =>
  name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'file';

// ---------------------------------------------------------------- courses

export async function listCourses(): Promise<Course[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'courses'));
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

export type CourseInput = Omit<
  Course,
  'id' | 'createdAt' | 'updatedAt' | 'lessonCount' | 'typeCounts'
> & { id?: string };

/** Creates or updates a course and returns its id. */
export async function saveCourse(input: CourseInput): Promise<string> {
  const { database, collection, doc, setDoc } = await getDb();
  const now = Date.now();
  const { id, ...fields } = input;

  if (id) {
    await setDoc(
      doc(database, 'courses', id),
      clean({ ...fields, updatedAt: now }),
      { merge: true },
    );
    return id;
  }

  const ref = doc(collection(database, 'courses'));
  await setDoc(ref, {
    ...clean(fields),
    lessonCount: 0,
    typeCounts: { video: 0, pdf: 0, assignment: 0, note: 0, test: 0 },
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function deleteCourse(courseId: string): Promise<void> {
  const { database, collection, doc, getDocs, deleteDoc } = await getDb();
  for (const sub of ['content', 'lessons', 'sections']) {
    const snap = await getDocs(collection(database, 'courses', courseId, sub));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
  await deleteDoc(doc(database, 'courses', courseId));
}

// ------------------------------------------------------------ curriculum

export interface Curriculum {
  sections: Section[];
  lessons: Lesson[];
  contents: Record<string, LessonContent>;
}

export async function getCurriculum(courseId: string): Promise<Curriculum> {
  const { database, collection, getDocs } = await getDb();
  const [secSnap, lesSnap, conSnap] = await Promise.all([
    getDocs(collection(database, 'courses', courseId, 'sections')),
    getDocs(collection(database, 'courses', courseId, 'lessons')),
    getDocs(collection(database, 'courses', courseId, 'content')),
  ]);

  const sections = secSnap.docs
    .map((d) => ({ ...(d.data() as Omit<Section, 'id'>), id: d.id }))
    .sort((a, b) => a.order - b.order);
  const lessons = lesSnap.docs
    .map((d) => ({ ...(d.data() as Omit<Lesson, 'id'>), id: d.id }))
    .sort((a, b) => a.order - b.order);
  const contents: Record<string, LessonContent> = {};
  conSnap.docs.forEach((d) => (contents[d.id] = d.data() as LessonContent));

  return { sections, lessons, contents };
}

/** Keeps the denormalised lesson counts on the course document correct. */
export async function recalcCourseStats(courseId: string): Promise<void> {
  const { database, collection, doc, getDocs, setDoc } = await getDb();
  const snap = await getDocs(collection(database, 'courses', courseId, 'lessons'));

  const typeCounts: LessonTypeCounts = { video: 0, pdf: 0, assignment: 0, note: 0, test: 0 };
  snap.docs.forEach((d) => {
    const type = d.data().type as LessonType;
    if (type in typeCounts) typeCounts[type] += 1;
  });

  await setDoc(
    doc(database, 'courses', courseId),
    { lessonCount: snap.size, typeCounts, updatedAt: Date.now() },
    { merge: true },
  );
}

export async function saveSection(
  courseId: string,
  section: { id?: string; title: string; order: number },
): Promise<string> {
  const { database, collection, doc, setDoc } = await getDb();
  const ref = section.id
    ? doc(database, 'courses', courseId, 'sections', section.id)
    : doc(collection(database, 'courses', courseId, 'sections'));
  await setDoc(ref, { title: section.title, order: section.order }, { merge: true });
  return ref.id;
}

export async function deleteSection(courseId: string, sectionId: string): Promise<void> {
  const { database, collection, doc, getDocs, query, where, deleteDoc } =
    await getDb();
  const lessons = await getDocs(
    query(collection(database, 'courses', courseId, 'lessons'), where('sectionId', '==', sectionId)),
  );
  await Promise.all(
    lessons.docs.flatMap((l) => [
      deleteDoc(l.ref),
      deleteDoc(doc(database, 'courses', courseId, 'content', l.id)),
    ]),
  );
  await deleteDoc(doc(database, 'courses', courseId, 'sections', sectionId));
  await recalcCourseStats(courseId);
}

/** Allocates a lesson id up front so files can be uploaded under it before saving. */
export async function newLessonId(courseId: string): Promise<string> {
  const { database, collection, doc } = await getDb();
  return doc(collection(database, 'courses', courseId, 'lessons')).id;
}

export async function saveLesson(
  courseId: string,
  lesson: Omit<Lesson, 'id'> & { id: string },
  content: LessonContent,
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  const { id, ...meta } = lesson;
  await setDoc(doc(database, 'courses', courseId, 'lessons', id), clean(meta));
  // `content` is replaced wholesale so switching a lesson's type leaves no stale fields
  await setDoc(doc(database, 'courses', courseId, 'content', id), clean(content as Record<string, unknown>));
  await recalcCourseStats(courseId);
}

export async function deleteLesson(courseId: string, lessonId: string): Promise<void> {
  const { database, doc, deleteDoc } = await getDb();
  await deleteDoc(doc(database, 'courses', courseId, 'lessons', lessonId));
  await deleteDoc(doc(database, 'courses', courseId, 'content', lessonId));
  await recalcCourseStats(courseId);
}

/** Swaps the `order` of two sections or two lessons. */
export async function swapOrder(
  courseId: string,
  kind: 'sections' | 'lessons',
  a: { id: string; order: number },
  b: { id: string; order: number },
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await Promise.all([
    setDoc(doc(database, 'courses', courseId, kind, a.id), { order: b.order }, { merge: true }),
    setDoc(doc(database, 'courses', courseId, kind, b.id), { order: a.order }, { merge: true }),
  ]);
}

// ----------------------------------------------------------------- files

export async function uploadCourseFile(
  courseId: string,
  lessonId: string,
  file: File,
): Promise<{ path: string; name: string }> {
  const { storage, ref, uploadBytes } = await getStorage();
  const path = `courses/${courseId}/${lessonId}/${Date.now()}-${safeName(file.name)}`;
  await uploadBytes(ref(storage, path), file, { contentType: file.type || undefined });
  return { path, name: file.name };
}

export async function uploadCover(file: File): Promise<string> {
  const { storage, ref, uploadBytes, getDownloadURL } = await getStorage();
  const path = `course-covers/${Date.now()}-${safeName(file.name)}`;
  await uploadBytes(ref(storage, path), file, { contentType: file.type });
  return getDownloadURL(ref(storage, path));
}

/** A home page banner picture, readable by everyone. */
export async function uploadBanner(file: File): Promise<string> {
  const { storage, ref, uploadBytes, getDownloadURL } = await getStorage();
  const path = `site/${Date.now()}-${safeName(file.name)}`;
  await uploadBytes(ref(storage, path), file, { contentType: file.type });
  return getDownloadURL(ref(storage, path));
}

export async function storageDownloadUrl(path: string): Promise<string> {
  const { storage, ref, getDownloadURL } = await getStorage();
  return getDownloadURL(ref(storage, path));
}

// -------------------------------------------------------------- students

export interface StudentRow {
  id: string;
  name?: string;
  email?: string;
  role?: string;
  createdAt?: number;
  enrollments: Enrollment[];
}

export async function listStudents(): Promise<StudentRow[]> {
  const { database, collection, getDocs } = await getDb();
  const [users, enrollments] = await Promise.all([
    getDocs(collection(database, 'users')),
    getDocs(collection(database, 'enrollments')),
  ]);

  const byUser = new Map<string, Enrollment[]>();
  enrollments.docs.forEach((d) => {
    const e = { ...(d.data() as Omit<Enrollment, 'id'>), id: d.id };
    byUser.set(e.userId, [...(byUser.get(e.userId) ?? []), e]);
  });

  return users.docs
    .map((d) => ({
      ...(d.data() as Omit<StudentRow, 'id' | 'enrollments'>),
      id: d.id,
      enrollments: byUser.get(d.id) ?? [],
    }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function enrollStudent(
  student: { id: string; name?: string; email?: string },
  course: { id: string; title: string },
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await setDoc(
    doc(database, 'enrollments', `${student.id}_${course.id}`),
    clean({
      userId: student.id,
      userName: student.name,
      userEmail: student.email,
      courseId: course.id,
      courseTitle: course.title,
      source: 'manual',
      createdAt: Date.now(),
    }),
  );
}

export async function unenrollStudent(enrollmentId: string): Promise<void> {
  const { database, doc, deleteDoc } = await getDb();
  await deleteDoc(doc(database, 'enrollments', enrollmentId));
}

// ----------------------------------------------------------- submissions

export async function listSubmissions(): Promise<Submission[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'submissions'));
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Submission, 'id'>), id: d.id }))
    .sort((a, b) => b.submittedAt - a.submittedAt);
}

export async function gradeSubmission(
  id: string,
  grade: { marks: number; feedback: string },
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await setDoc(
    doc(database, 'submissions', id),
    { status: 'graded', marks: grade.marks, feedback: grade.feedback, gradedAt: Date.now() },
    { merge: true },
  );
}

// -------------------------------------------------------------- messages

export interface Enquiry {
  id: string;
  name?: string;
  email?: string;
  contact?: string;
  message?: string;
}

export interface QuestionFeedback {
  id: string;
  email?: string;
  feedback?: string;
  questionId?: string;
  resolved?: boolean;
  createdAt?: number;
}

export async function listMessages(): Promise<{
  enquiries: Enquiry[];
  feedbacks: QuestionFeedback[];
}> {
  const { database, collection, getDocs } = await getDb();
  const [c, f] = await Promise.all([
    getDocs(collection(database, 'contacts')),
    getDocs(collection(database, 'feedbacks')),
  ]);
  return {
    enquiries: c.docs.map((d) => ({ ...(d.data() as Omit<Enquiry, 'id'>), id: d.id })),
    feedbacks: f.docs
      .map((d) => ({ ...(d.data() as Omit<QuestionFeedback, 'id'>), id: d.id }))
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
  };
}

// ------------------------------------------------------------- dashboard

export interface DashboardStats {
  students: number;
  studentsLast30: number;
  coursesTotal: number;
  coursesLive: number;
  coursesHidden: number;
  enrollments: number;
  enrollmentsLast7: number;
  toGrade: number;
  revenue: number;
  paidOrders: number;
  seriesLive: number;
  typeCounts: LessonTypeCounts;
  totalLessons: number;
  /** Last 12 months, oldest first */
  monthly: { label: string; count: number }[];
  recentEnrollments: Enrollment[];
  pendingSubmissions: Submission[];
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const { database, collection, getDocs } = await getDb();
  const [courses, students, submissions, ordersSnap, seriesSnap] = await Promise.all([
    listCourses(),
    listStudents(),
    listSubmissions(),
    getDocs(collection(database, 'orders')),
    getDocs(collection(database, 'testSeries')),
  ]);
  const paid = ordersSnap.docs.map((d) => d.data()).filter((o) => o.status === 'paid');
  // Test payments (local computer only) never count as money
  const revenue = paid.filter((o) => o.gateway === 'razorpay' || o.gateway === 'manual').reduce((s, o) => s + (Number(o.amount) || 0), 0);

  const enrollments = students
    .flatMap((s) => s.enrollments)
    .sort((a, b) => b.createdAt - a.createdAt);

  const day = 86_400_000;
  const now = Date.now();

  const monthly: { label: string; count: number }[] = [];
  const base = new Date();
  for (let i = 11; i >= 0; i--) {
    const start = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const end = new Date(base.getFullYear(), base.getMonth() - i + 1, 1);
    monthly.push({
      label: start.toLocaleString('en-IN', { month: 'short' }),
      count: enrollments.filter(
        (e) => e.createdAt >= start.getTime() && e.createdAt < end.getTime(),
      ).length,
    });
  }

  const typeCounts: LessonTypeCounts = { video: 0, pdf: 0, assignment: 0, note: 0, test: 0 };
  courses.forEach((c) => {
    (Object.keys(typeCounts) as LessonType[]).forEach((t) => {
      typeCounts[t] += c.typeCounts?.[t] ?? 0;
    });
  });

  const realStudents = students.filter((s) => !s.role || s.role === 'student' || s.role === 'user');

  return {
    students: realStudents.length,
    studentsLast30: realStudents.filter((s) => (s.createdAt ?? 0) > now - 30 * day).length,
    coursesTotal: courses.length,
    coursesLive: courses.filter((c) => c.status === 'published').length,
    coursesHidden: courses.filter((c) => c.status !== 'published').length,
    enrollments: enrollments.length,
    enrollmentsLast7: enrollments.filter((e) => e.createdAt > now - 7 * day).length,
    toGrade: submissions.filter((s) => s.status === 'submitted').length,
    revenue,
    paidOrders: paid.length,
    seriesLive: seriesSnap.docs.filter((d) => d.data().status === 'published').length,
    typeCounts,
    totalLessons: Object.values(typeCounts).reduce((a, b) => a + b, 0),
    monthly,
    recentEnrollments: enrollments.slice(0, 5),
    pendingSubmissions: submissions.filter((s) => s.status === 'submitted').slice(0, 5),
  };
}
