import { Dispatch, SetStateAction } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { Button } from 'cim-atoms';

interface Props {
  currentQuestion: number;
  setCurrentQuestion: Dispatch<SetStateAction<number>>;
  onMarkReview: (index: number) => void;
  totalQuestions: number;
  /** Opens the "submit test?" confirmation */
  onRequestSubmit: () => void;
  isSubmitted: boolean;
  isMarkedForReview: boolean;
}

/**
 * Previous / mark / next controls.
 * Fixed to the bottom of the screen on phones and tablets (thumb reach),
 * inline under the question on large screens.
 */
export default function ExamActionButton({
  onMarkReview,
  isSubmitted,
  currentQuestion,
  setCurrentQuestion,
  totalQuestions,
  onRequestSubmit,
  isMarkedForReview,
}: Props) {
  const isLast = currentQuestion === totalQuestions - 1;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card pb-safe lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:pb-0 lg:mt-6">
      <div className="max-w-6xl mx-auto flex items-center gap-2 px-4 py-3 sm:px-6 lg:px-0 lg:py-0">
        <Button
          variant="outline"
          className="h-12 px-4 lg:h-11"
          disabled={currentQuestion === 0}
          onClick={() => setCurrentQuestion((prev) => prev - 1)}
        >
          <ChevronLeft />
          <span className="hidden sm:inline">Previous</span>
          <span className="sm:hidden sr-only">Previous</span>
        </Button>

        {!isSubmitted && (
          <Button
            variant="outline"
            aria-pressed={isMarkedForReview}
            className={
              isMarkedForReview
                ? 'h-12 px-4 lg:h-11 border-gold bg-gold/20 text-foreground hover:bg-gold/30'
                : 'h-12 px-4 lg:h-11'
            }
            onClick={() => onMarkReview(currentQuestion)}
          >
            <Flag />
            <span className="hidden sm:inline">
              {isMarkedForReview ? 'Unmark review' : 'Mark for review'}
            </span>
            <span className="sm:hidden">{isMarkedForReview ? 'Marked' : 'Mark'}</span>
          </Button>
        )}

        <div className="flex-1" />

        {isSubmitted && (
          <Button asChild variant="outline" className="h-12 px-4 lg:h-11">
            <Link to="/">Home</Link>
          </Button>
        )}

        {!isLast && (
          <Button
            className="h-12 px-5 font-semibold lg:h-11"
            onClick={() => setCurrentQuestion((prev) => prev + 1)}
          >
            Next
            <ChevronRight />
          </Button>
        )}

        {isLast && !isSubmitted && (
          <Button className="h-12 px-6 font-semibold lg:h-11" onClick={onRequestSubmit}>
            Submit test
          </Button>
        )}
      </div>
    </div>
  );
}
