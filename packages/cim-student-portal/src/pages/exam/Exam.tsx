import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useExamLock } from '@/hooks/useExamLock';
import { exitFullscreen } from '@/lib/fullscreen';
import FullscreenGate from '@/components/Test/FullscreenGate';
import { Link, useLocation } from 'react-router';
import { LayoutGrid } from 'lucide-react';
import { AnswerStatus, Options } from '../../types/exam';
import ExamTimer from '../../components/Exam/ExamTimer';
import QuestionPalette from '../../components/Exam/QuestionPalette';
import ExamActionButton from '../../components/Exam/ExamActionButton';
import { Question } from '../../types/types';
import ReportQuestion from '../../components/Exam/ReportQuestion';
import CorrectAnswer from '../../components/Exam/CorrectAnswer';
import MCQOption from '../../components/Exam/Options/MCQOption';
import TextOption from '../../components/Exam/Options/TextOption';
import NumericalOption from '../../components/Exam/Options/NumericalOption';
import MSQOption from '../../components/Exam/Options/MSQOption';
import TableOption from '../../components/Exam/Options/TableOption';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import useGetExamQuestions from '@/hooks/useGetExamQuestions';
import {
  Result,
  useExamSubmitMutation,
} from '@/hooks/mutations/useExamSubmitMutation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  CimLoader,
} from 'cim-atoms';

export default function Exam() {
  const location = useLocation();
  const examParams =
    (location.state as Record<string, any> | null) ??
    window.history.state?.usr ??
    window.history.state ??
    {};
  const { time, difficulty, chapter, questionsCount } = examParams;
  const hasSession = Boolean(chapter?.id && difficulty && questionsCount);

  const {
    data: questions,
    isFetching,
    isError,
    error,
  } = useGetExamQuestions({
    difficulty: difficulty || '',
    chapter: chapter?.id || '',
    questions: parseInt(questionsCount, 10) || 0,
  });
  const { mutateAsync: submitExam, isPending: isSubmittingExam } =
    useExamSubmitMutation();

  const [answerState, setAnswerState] = useState<Record<string, any>>({});
  const [currentQuestion, setCurrentQuestion] = useState<number>(0);
  const [examState, setExamState] = useState<Record<string, AnswerStatus>>({});
  const [result, setResult] = useState<Result | undefined>(undefined);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const isSubmitted = result !== undefined;

  const question = questions && questions[currentQuestion];

  const onSubmit = async () => {
    try {
      const score = await submitExam({
        answers: answerState,
        difficulty,
        time,
        chapter: chapter.name,
      });
      setResult(score);
      void exitFullscreen();
    } catch (e) {
      toast.error(`${e instanceof Error ? e.message : 'Could not submit.'} Check your connection and submit again.`);
    }
  };

  // Held on the test from the first question until it is submitted
  const lock = useExamLock(hasSession && !!questions?.length && !isSubmitted);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentQuestion]);

  useEffect(() => {
    if (!questions || questions.length === 0) return;
    setExamState(
      questions.reduce(
        (acc: object, item: Question) => ({
          ...acc,
          [item.id]: AnswerStatus.UnAnswered,
        }),
        {},
      ),
    );

    const state: Record<string, any> = {};
    questions.forEach((q: Question) => {
      if (q.type === 'Table') {
        state[q.id] = {};
      } else {
        state[q.id] = '';
      }
    });

    setAnswerState(state);
  }, [questions]);

  const handleChange = (questionId: string, value: any) => {
    setExamState((prev) => ({ ...prev, [questionId]: AnswerStatus.Answered }));
    setAnswerState((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleTableChange = (questionId: string, newValue: any) => {
    setExamState((prev) => ({ ...prev, [questionId]: AnswerStatus.Answered }));
    setAnswerState((prev) => {
      const v = prev[questionId];
      return { ...prev, [questionId]: { ...v, ...newValue } };
    });
  };

  const resetTable = (questionId: string) => {
    setAnswerState((prev) => {
      return { ...prev, [questionId]: {} };
    });
  };

  const onMarkReview = (index: number) => {
    if (!questions) return;

    setExamState((prev) => {
      const questionId = questions[index].id;

      if (prev[questionId] === AnswerStatus.Marked) {
        if (answerState[questionId]) {
          return { ...prev, [questionId]: AnswerStatus.Answered };
        }

        return { ...prev, [questionId]: AnswerStatus.UnAnswered };
      } else {
        return { ...prev, [questionId]: AnswerStatus.Marked };
      }
    });
  };

  if (!hasSession) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold">Test session not found</h1>
        <p className="mt-1 text-muted-foreground">
          Please start a new test from the home page.
        </p>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    );
  }

  if (isFetching || isSubmittingExam) return <CimLoader fullPage />;
  if (isError) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold text-destructive">Could not load the questions</h1>
        <p className="mt-1 text-muted-foreground">
          {error instanceof Error ? error.message : 'Something went wrong.'} Please try again.
        </p>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    );
  }
  if (!questions || questions.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold">No questions found</h1>
        <p className="mt-1 text-muted-foreground">
          There are no questions for this chapter and difficulty yet. Try another chapter.
        </p>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    );
  }

  const statuses = Object.values(examState);
  const answered = statuses.filter(
    (s) => s === AnswerStatus.Answered || s === AnswerStatus.Marked,
  ).length;
  const marked = statuses.filter((s) => s === AnswerStatus.Marked).length;
  const total = questions.length;
  const score = result?.score ?? 0;

  return (
    <div className="pb-20 lg:pb-0">
      {/* Sticky test bar: chapter, timer, question list (phones and tablets) */}
      <div className="exam-bar sticky z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-background/95 backdrop-blur border-b border-border top-[calc(3.5rem+var(--sat))] md:top-[calc(4rem+var(--sat))]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-bold truncate">{chapter.name}</h1>
            <p className="text-xs text-muted-foreground">
              {difficulty} · Question {currentQuestion + 1} of {total}
              {question && <span className="font-mono"> · ID {question.id}</span>}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isSubmitted && (
              <ExamTimer time={time} paused={isSubmitted} onExpire={onSubmit} />
            )}
            <Button
              variant="outline"
              className="lg:hidden h-10 px-3"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open question list"
            >
              <LayoutGrid />
              <span className="hidden sm:inline">Questions</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Result summary after submitting */}
      {isSubmitted && (
        <section
          aria-label="Your result"
          className="mt-5 rounded-lg border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm text-muted-foreground">Your score</p>
            <p className="text-4xl font-extrabold">
              {score}
              <span className="text-xl text-muted-foreground font-bold"> / {total}</span>
            </p>
          </div>
          <div className="text-sm text-muted-foreground max-w-sm">
            Go through each question below to see the correct answer and a hint. Wrong answers are
            saved to your account for revision.
          </div>
          <Button asChild variant="outline" className="h-11 px-5">
            <Link to="/student/history">View history</Link>
          </Button>
        </section>
      )}

      <div className="mt-5 grid lg:grid-cols-[1fr_18rem] gap-6 lg:gap-8 items-start">
        {/* Question */}
        <div className="min-w-0 max-w-3xl">
          {question && (
            <>
              <div
                className="mb-5 text-lg leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: replaceLatexWithEquations(question?.question),
                }}
              />

              {question.type === 'MCQ' && (
                <MCQOption
                  id={question.id}
                  value={answerState[question.id]}
                  options={question.options}
                  onChange={(options: Options) => handleChange(question.id, options)}
                  disabled={isSubmitted}
                />
              )}

              {question.type === 'MSQ' && (
                <MSQOption
                  id={question.id}
                  value={answerState[question.id]}
                  options={question.options}
                  onChange={(options: Options) => handleChange(question.id, options)}
                  disabled={isSubmitted}
                />
              )}

              {question.type === 'Text' && (
                <TextOption
                  value={answerState[question.id]}
                  onChange={(options: Options) => handleChange(question.id, options)}
                  disabled={isSubmitted}
                />
              )}

              {question.type === 'Numerical' && (
                <NumericalOption
                  value={answerState[question.id]}
                  onChange={(options: Options) => handleChange(question.id, options)}
                  disabled={isSubmitted}
                />
              )}

              {question.type === 'Table' && (
                <TableOption
                  id={question.id}
                  value={answerState[question.id]}
                  leftOptions={question.leftOptions}
                  rightOptions={question.rightOptions}
                  onChange={handleTableChange}
                  reset={resetTable}
                  hideExtra={isSubmitted}
                  hideReset={isSubmitted}
                />
              )}

              {isSubmitted && (
                <CorrectAnswer question={question} result={result.answers[question.id]} />
              )}

              <ExamActionButton
                onMarkReview={onMarkReview}
                totalQuestions={total}
                currentQuestion={currentQuestion}
                setCurrentQuestion={setCurrentQuestion}
                isSubmitted={isSubmitted}
                isMarkedForReview={examState[question.id] === AnswerStatus.Marked}
                onRequestSubmit={() => setConfirmOpen(true)}
              />
            </>
          )}
        </div>

        {/* Question palette: side panel on large screens */}
        <aside
          aria-label="Question list"
          className="hidden lg:block sticky top-40 rounded-lg border border-border bg-card p-5"
        >
          <h2 className="font-semibold mb-3">Questions</h2>
          <QuestionPalette
            examState={examState}
            currentQuestion={currentQuestion}
            onSelect={setCurrentQuestion}
            result={result}
          />

          {!isSubmitted && (
            <Button className="w-full h-11 mt-5 font-semibold" onClick={() => setConfirmOpen(true)}>
              Submit test
            </Button>
          )}
        </aside>
      </div>

      {question && <ReportQuestion floating key={question.id} questionId={question.id} />}

      {lock.outside && <FullscreenGate onReturn={lock.goFullscreen} />}

      {/* Palette as a dialog on phones and tablets */}
      <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <DialogContent className="sm:max-w-sm p-6">
          <DialogHeader>
            <DialogTitle>Questions</DialogTitle>
            <DialogDescription>
              {isSubmitted
                ? 'Tap a question to review it.'
                : `${answered} of ${total} answered. Tap a question to jump to it.`}
            </DialogDescription>
          </DialogHeader>
          <QuestionPalette
            examState={examState}
            currentQuestion={currentQuestion}
            onSelect={(i) => {
              setCurrentQuestion(i);
              setPaletteOpen(false);
            }}
            result={result}
          />
          {!isSubmitted && (
            <Button
              className="w-full h-11 mt-2 font-semibold"
              onClick={() => {
                setPaletteOpen(false);
                setConfirmOpen(true);
              }}
            >
              Submit test
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {/* Submit confirmation */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your test?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answered} of {total} questions
              {marked > 0 ? ` and marked ${marked} for review` : ''}.
              {total - answered > 0
                ? ` ${total - answered} unanswered question${total - answered === 1 ? '' : 's'} will count as wrong.`
                : ''}{' '}
              You cannot change your answers after submitting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction onClick={onSubmit}>Submit test</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
