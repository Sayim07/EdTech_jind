export enum AnswerStatus {
  UnAnswered = 'unanswered',
  Visited = 'visited',
  Marked = 'marked',
  Answered = 'answered',
}

export type MSQAnswer = string[];
export type TableAnswer = Array<{ left: string; right: string }>;
export type Options = string | MSQAnswer | TableAnswer;
