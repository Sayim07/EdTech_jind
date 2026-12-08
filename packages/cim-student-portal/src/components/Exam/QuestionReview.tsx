import { ResultAnswer } from '@/hooks/mutations/useExamSubmitMutation';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { Question } from '@/types/types';
import clsx from 'clsx';
import CorrectAnswer from './CorrectAnswer';
import ReportQuestion from './ReportQuestion';
import MCQOption from './Options/MCQOption';
import MSQOption from './Options/MSQOption';
import NumericalOption from './Options/NumericalOption';
import TableOption from './Options/TableOption';
import TextOption from './Options/TextOption';

type Props = {
  question: Question;
  resultAnswer: ResultAnswer;
  index?: number;
};

export default function QuestionReview({
  question,
  resultAnswer,
  index,
}: Props) {
  const userAnswer = resultAnswer?.answer;

  return (
    <div
      className={clsx(
        'border rounded-sm p-4 mb-4 min-w-0',
        resultAnswer?.isCorrect
          ? 'border-green-300 bg-green-50/40'
          : 'border-red-300 bg-red-50/40',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="text-sm font-semibold text-muted-foreground">
          {typeof index === 'number' ? `Question ${index + 1}` : 'Question'}
          <span className="ml-2 font-normal capitalize text-muted-foreground">
            · {question.type}
            {question.difficulty ? ` · ${question.difficulty}` : ''}
          </span>
        </div>
        <span
          className={clsx(
            'text-xs font-semibold px-2 py-1 rounded-sm shrink-0',
            resultAnswer?.isCorrect
              ? 'bg-green-200 text-green-900'
              : 'bg-red-200 text-red-900',
          )}
        >
          {resultAnswer?.isCorrect ? 'Correct' : 'Incorrect'}
        </span>
      </div>

      <div
        className="mb-4 min-w-0 overflow-x-auto [&_img]:h-auto [&_img]:max-w-full [&_.katex-display]:overflow-x-auto"
        dangerouslySetInnerHTML={{
          __html: replaceLatexWithEquations(question.question),
        }}
      />

      {question.type === 'MCQ' && (
        <MCQOption
          id={question.id}
          value={(userAnswer as string) || ''}
          options={question.options}
          onChange={() => undefined}
          disabled
        />
      )}

      {question.type === 'MSQ' && (
        <MSQOption
          id={question.id}
          value={(userAnswer as string[]) || []}
          options={question.options}
          onChange={() => undefined}
          disabled
        />
      )}

      {question.type === 'Text' && (
        <TextOption
          value={(userAnswer as string) || ''}
          onChange={() => undefined}
          disabled
        />
      )}

      {question.type === 'Numerical' && (
        <NumericalOption
          value={(userAnswer as string) || ''}
          onChange={() => undefined}
          disabled
        />
      )}

      {question.type === 'Table' && (
        <TableOption
          id={question.id}
          value={(userAnswer as any) || {}}
          leftOptions={question.leftOptions}
          rightOptions={question.rightOptions}
          onChange={() => undefined}
          reset={() => undefined}
          hideExtra
          hideReset
        />
      )}

      {resultAnswer && (
        <CorrectAnswer question={question} result={resultAnswer} />
      )}
      <ReportQuestion questionId={question.id} className="mt-2 -ml-3" />
    </div>
  );
}
