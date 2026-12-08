import { ResultAnswer } from '@/hooks/mutations/useExamSubmitMutation';
import { Options } from './exam';
import { Question } from './types';

export type ExamResultDoc = {
  id: string;
  userId: string;
  score: number;
  chapter: string;
  difficulty: string;
  time: string | number;
  answers: Record<string, Options>;
  result: Record<string, ResultAnswer>;
  createdAt: string;
};

export type WrongAnswerItem = {
  questionId: string;
  question: Question;
  resultAnswer: ResultAnswer;
  examResultId: string;
  chapterName: string;
  difficulty: string;
  createdAt: string;
};
