// What a question needs before it can be saved. Returns the first thing missing, or nothing.
import type { Question } from '@/types/types';

const blank = (html: unknown) => {
  const text = String(html ?? '');
  return !/<(img|math|table)\b/i.test(text) && !text.replace(/<[^>]*>|&nbsp;/g, '').trim();
};

export function missingFrom(q: Partial<Question>): string | null {
  const answer = String(q.correctAnswer ?? '').trim();
  const options = (q.options ?? []) as { value?: string }[];
  if (blank(q.question)) return 'Write the question first.';
  if (!q.difficulty) return 'Choose a difficulty.';
  if (!q.type) return 'Choose the question type.';
  if (q.type === 'MCQ' || q.type === 'MSQ') {
    if (options.length < 2 || options.some((o) => blank(o.value))) return 'Add at least two options and fill each one.';
    if (!q.correctAnswer || !q.correctAnswer.length) return 'Mark the correct answer.';
  }
  if (q.type === 'Numerical') {
    if (!answer || !Number.isFinite(Number(answer))) return 'Enter the numerical answer.';
    if (q.decimalPrecision === undefined || q.decimalPrecision < 0) return 'Enter the decimal precision (0 for whole numbers).';
  }
  if (q.type === 'Text' && !answer) return 'Enter the answer.';
  return null;
}
