/** Question bank subjects. Single lower-case words: they are used in addresses. */
export const SUBJECTS = ['management', 'finance', 'marketing', 'technology', 'health', 'law', 'languages', 'gastronomy'] as const;

/** What a student is studying towards, for profile targeting */
export const TARGET_EXAMS = [
  'Certificate',
  'Diploma',
  'Advanced Diploma',
  'Food History',
] as const;

/** Full exam list used when tagging questions in admin */
export const QUESTION_EXAM_OPTIONS = [
  ...TARGET_EXAMS,
  'OTHERS',
  'CIM In-house',
] as const;

export type TargetExam = (typeof TARGET_EXAMS)[number];
