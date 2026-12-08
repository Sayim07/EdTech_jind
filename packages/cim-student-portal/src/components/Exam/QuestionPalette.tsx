import clsx from 'clsx';
import { AnswerStatus } from '../../types/exam';
import { Result } from '@/hooks/mutations/useExamSubmitMutation';

type Tone = 'answered' | 'unanswered' | 'marked' | 'correct' | 'wrong';

function toneFor(status: AnswerStatus, isCorrect?: boolean): Tone {
  if (isCorrect === true) return 'correct';
  if (isCorrect === false) return 'wrong';
  if (status === AnswerStatus.Marked) return 'marked';
  if (status === AnswerStatus.Answered) return 'answered';
  return 'unanswered';
}

const toneClass: Record<Tone, string> = {
  answered: 'bg-primary text-primary-foreground border-primary',
  unanswered: 'bg-card text-foreground border-border hover:bg-muted',
  marked: 'bg-gold text-gold-foreground border-gold',
  correct: 'bg-success text-white border-success',
  wrong: 'bg-destructive text-white border-destructive',
};

const toneLabel: Record<Tone, string> = {
  answered: 'answered',
  unanswered: 'not answered',
  marked: 'marked for review',
  correct: 'correct',
  wrong: 'wrong',
};

interface Props {
  examState: Record<string, AnswerStatus>;
  currentQuestion: number;
  onSelect: (index: number) => void;
  result?: Result;
}

export default function QuestionPalette({
  examState,
  currentQuestion,
  onSelect,
  result,
}: Props) {
  const ids = Object.keys(examState);
  const submitted = result !== undefined;

  const legend: { tone: Tone; text: string }[] = submitted
    ? [
        { tone: 'correct', text: 'Correct' },
        { tone: 'wrong', text: 'Wrong' },
        { tone: 'unanswered', text: 'Skipped' },
      ]
    : [
        { tone: 'answered', text: 'Answered' },
        { tone: 'marked', text: 'Marked' },
        { tone: 'unanswered', text: 'Not answered' },
      ];

  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {ids.map((id, index) => {
          const tone = toneFor(examState[id], result?.answers[id]?.isCorrect);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(index)}
              aria-label={`Question ${index + 1}, ${toneLabel[tone]}`}
              aria-current={index === currentQuestion ? 'true' : undefined}
              className={clsx(
                'h-11 rounded-md border text-sm font-semibold transition-colors',
                toneClass[tone],
                index === currentQuestion &&
                  'ring-2 ring-ring ring-offset-2 ring-offset-background',
              )}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {legend.map(({ tone, text }) => (
          <li key={text} className="flex items-center gap-1.5">
            <span className={clsx('w-3 h-3 rounded-sm border', toneClass[tone])} />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}
