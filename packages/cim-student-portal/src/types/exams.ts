/** Student-facing exams for profile targeting */
export const TARGET_EXAMS = [
  'WBJEE',
  'JEE MAINS',
  'JEE ADVANCED',
  'NEET',
  'B.Arch',
] as const;

/** Full exam list used when tagging questions in admin */
export const QUESTION_EXAM_OPTIONS = [
  ...TARGET_EXAMS,
  'OTHERS',
  'CIM In-house',
] as const;

export type TargetExam = (typeof TARGET_EXAMS)[number];
