import clsx from 'clsx';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { ResultAnswer } from '@/hooks/mutations/useExamSubmitMutation';
import { Question } from '@/types/types';
import TableOption from './Options/TableOption';

export default function CorrectAnswer({
  question,
  result,
}: {
  question: Question;
  result: ResultAnswer;
}) {
  const correctAnswerItems = () => {
    if (!result.correctAnswer && question.type !== 'Table') return;
    if (Array.isArray(question.correctAnswer)) {
      return question?.correctAnswer.map((answer) => {
        const correctOption = question.options.find(
          (option) => option.id === answer,
        );
        if (!correctOption) return null;

        return (
          <div
            key={correctOption.id}
            dangerouslySetInnerHTML={{
              __html: replaceLatexWithEquations(correctOption.value),
            }}
          />
        );
      });
    }

    if (question.type === 'MCQ' && typeof result.correctAnswer === 'string') {
      const correctAnswer = result.correctAnswer as string;
      const correctOption = question.options.find(
        (option) => option.id === correctAnswer,
      );
      if (!correctOption) return;

      return (
        <div
          key={correctOption.id}
          dangerouslySetInnerHTML={{
            __html: replaceLatexWithEquations(correctOption.value),
          }}
        />
      );
    }

    if (question.type === 'Table') {
      return (
        <TableOption
          leftOptions={question.leftOptions}
          rightOptions={question.rightOptions}
          value={result.correctAnswer as any}
          hideExtra
          hideReset
        />
      );
    }

    return <div>{result.correctAnswer.toString()}</div>;
  };

  return (
    <>
      <div
        className={clsx(
          result.isCorrect ? 'bg-green-300' : 'bg-red-300',
          'p-4 rounded-sm my-6',
        )}
      >
        <h5 className="font-semibold">Correct Answer:</h5>
        {correctAnswerItems()}
      </div>

      {result.hint && (
        <div className="bg-blue-200 p-4 rounded-sm mb-4">
          <h5 className="font-semibold">Hint:</h5>
          <div
            dangerouslySetInnerHTML={{
              __html: replaceLatexWithEquations(result.hint),
            }}
          />
        </div>
      )}
    </>
  );
}
