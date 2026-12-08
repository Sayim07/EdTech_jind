/**
 * Course (LMS) data model, shared by the student and admin portals.
 *
 * Firestore layout
 *   courses/{courseId}                       public catalogue fields (published courses only for students)
 *   courses/{courseId}/sections/{sectionId}  public outline
 *   courses/{courseId}/lessons/{lessonId}    public outline, no secrets
 *   courses/{courseId}/content/{lessonId}    video id / PDF path / assignment brief (enrolled students only)
 *   enrollments/{userId}_{courseId}          who may open a course
 *   progress/{userId}_{courseId}             completed lessons and video positions
 *   submissions/{userId}_{lessonId}          assignment uploads and grades
 */

export type CourseStatus = 'draft' | 'published';
export type LessonType = 'video' | 'audio' | 'slides' | 'image' | 'pdf' | 'assignment' | 'note' | 'test';
export type EnrollmentSource = 'free' | 'manual' | 'payment' | 'offline' | 'batch' | 'bundle';

export interface LessonTypeCounts {
  video: number;
  audio: number;
  slides: number;
  image: number;
  pdf: number;
  assignment: number;
  note: number;
  test: number;
}

export interface Course {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  category: string;
  level: string;
  language: string;
  instructor: string;
  /** Selling price in rupees. 0 means free. */
  price: number;
  /** Struck-through list price in rupees (optional). */
  mrp: number;
  coverUrl?: string;
  status: CourseStatus;
  lessonCount: number;
  typeCounts?: LessonTypeCounts;
  /** Lower price until earlyUntil */
  earlyPrice?: number | null;
  earlyUntil?: number | null;
  /** Days of access after joining. Empty means for ever. */
  validityDays?: number | null;
  /** Who issues certificates: the site as soon as the work is done, or the institute by hand */
  certificateMode?: 'auto' | 'manual';
  /** Take what was paid for modules off the full course price */
  upgradeCredit?: boolean;
  ownerId?: string;
  facultyIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Section {
  id: string;
  title: string;
  order: number;
  /** Rupees for this module alone; 0 or missing means it is not sold on its own */
  price?: number;
  /** Heading the module sits under, e.g. "Origin of Food" */
  group?: string;
}

export interface Lesson {
  id: string;
  sectionId: string;
  title: string;
  type: LessonType;
  order: number;
  durationMin?: number;
  /** Anyone enrolled or not can open a free-preview lesson. */
  isFreePreview: boolean;
}

export interface LessonContent {
  /** 11-character YouTube id (unlisted video) */
  youtubeId?: string;
  /** Storage path of the PDF, e.g. courses/{courseId}/{lessonId}/notes.pdf */
  pdfPath?: string;
  pdfName?: string;
  /** Audio recording, PowerPoint slides or infographic */
  filePath?: string;
  fileName?: string;
  /** Assignment brief */
  instructions?: string;
  dueDate?: string;
  maxMarks?: number;
  attachmentPath?: string;
  attachmentName?: string;
  /** Plain reading material */
  noteText?: string;
  /** A timed MCQ test from a test series, placed inside the course */
  seriesId?: string;
  testId?: string;
}

export interface Enrollment {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  courseId: string;
  courseTitle?: string;
  source: EnrollmentSource;
  expiresAt?: number | null;
  orderId?: string | null;
  /** Ids of the modules bought one by one. Missing or null: the whole course */
  modules?: string[] | null;
  createdAt: number;
}

export interface CourseProgress {
  userId: string;
  courseId: string;
  completed: Record<string, boolean>;
  /** Video position in seconds, per lesson */
  positions: Record<string, number>;
  lastLessonId?: string;
  updatedAt: number;
}

export type SubmissionStatus = 'submitted' | 'graded';

export interface Submission {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  courseId: string;
  courseTitle?: string;
  lessonId: string;
  lessonTitle?: string;
  filePath: string;
  fileName: string;
  note?: string;
  status: SubmissionStatus;
  marks?: number;
  maxMarks?: number;
  feedback?: string;
  submittedAt: number;
  gradedAt?: number;
}

export const LESSON_TYPE_LABEL: Record<LessonType, string> = {
  video: 'Video',
  audio: 'Audio',
  slides: 'Slides',
  image: 'Infographic',
  pdf: 'PDF',
  assignment: 'Assignment',
  note: 'Reading',
  test: 'Test',
};

export const noLessons = (): LessonTypeCounts => ({ video: 0, audio: 0, slides: 0, image: 0, pdf: 0, assignment: 0, note: 0, test: 0 });

export const COURSE_CATEGORIES = ['Management', 'Finance', 'Marketing', 'Technology', 'Health', 'Law', 'Education', 'Travel', 'Food History', 'Other'] as const;
export const COURSE_LEVELS = ['Certificate', 'Diploma', 'Advanced Diploma', 'Beginner', 'All levels'] as const;
