import { useMutation } from '@tanstack/react-query';
import { Options } from '../../types/exam';
import { getFunctions } from '@/backend/functions';

export type ResultAnswer = {
  isCorrect: boolean;
  hint: string;
  correctAnswer: string | string[] | { left: string; right: string }[];
  answer: string | string[] | { left: string; right: string }[];
};
export type Result = {
  score: number;
  answers: Record<string, ResultAnswer>;
};
const getResult = async ({ answers, time, difficulty, chapter }: { answers: Record<string, Options>, time: string; difficulty: string, chapter: string }) => {
  const { functions, httpsCallable } = await getFunctions();
  const handleSubmitFn = httpsCallable(functions, 'completeExam');
  const result = await handleSubmitFn({ answers, time, difficulty, chapter });

  return result.data as Result;
};

export function useExamSubmitMutation() {
  return useMutation({
    mutationKey: ['submit_question'],
    mutationFn: getResult,
  });
}
