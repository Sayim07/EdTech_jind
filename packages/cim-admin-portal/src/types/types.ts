import { TableOption } from './table';

export type Topic = {
  id: string;
  chapterId: string;
  name: string;
};

export type QuestionCounts = {
  easyQuestions: number;
  mediumQuestions: number;
  hardQuestions: number;
};

export type Chapter = {
  id: string;
  subject: string;
  name: string;
  productionCounts?: QuestionCounts;
  developmentCounts?: QuestionCounts;
  /** @deprecated Legacy flat counts — prefer productionCounts/developmentCounts */
  easyQuestions?: number;
  mediumQuestions?: number;
  hardQuestions?: number;
};

export type Question = {
  id: string;
  topic: string;
  chapter: string;
  subject: string;
  question: string;
  hint: string;
  solution?: string;
  solutionVideo?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  type: 'MCQ' | 'Text' | 'Table' | 'MSQ' | 'Numerical';
  options: Array<{ id: string; value: string }>;
  tableOptions: Array<{ left: string; right: string }>;
  leftOptions: TableOption[];
  rightOptions: TableOption[];
  tableCorrectAnswer: Record<string, string>;
  correctAnswer: string[];
  decimalPrecision?: number;
  isTestQuestion?: boolean;
  isForReview?: boolean;
};

export type IQuestion = {
  correctTableOptions: Array<{ left: string; right: string }>;
} & Question;
