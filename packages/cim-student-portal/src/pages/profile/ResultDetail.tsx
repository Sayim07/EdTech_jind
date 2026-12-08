import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { Button, CimLoader } from 'cim-atoms';
import QuestionReview from '@/components/Exam/QuestionReview';
import { useExamResult } from '@/hooks/useExamResult';
import { useQuestionsByIds } from '@/hooks/useQuestionsByIds';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function ResultDetail() {
  const { resultId } = useParams<{ resultId: string }>();
  const { result, loading, error } = useExamResult(resultId);

  const questionIds = useMemo(() => {
    if (!result) return [];
    if (result.result && Object.keys(result.result).length > 0) {
      return Object.keys(result.result);
    }
    return Object.keys(result.answers || {});
  }, [result]);

  const {
    questions,
    loading: questionsLoading,
    error: questionsError,
  } = useQuestionsByIds(questionIds);

  if (loading || questionsLoading) return <CimLoader fullPage />;

  if (error || !result) {
    return (
      <div className="mt-4 max-w-4xl mx-auto pb-10">
        <div className="p-6 text-center text-red-600 border rounded-sm">
          {error || 'Result not found'}
        </div>
        <div className="mt-4">
          <Link to="/student/history">
            <Button variant="outline">Back to history</Button>
          </Link>
        </div>
      </div>
    );
  }

  const total =
    questionIds.length ||
    (result.answers ? Object.keys(result.answers).length : 0);

  return (
    <div className="mt-4 max-w-4xl mx-auto pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold">{result.chapter || 'Exam result'}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {result.difficulty ? `${result.difficulty} · ` : ''}
            Score {result.score}/{total}
            {result.createdAt ? ` · ${formatDate(result.createdAt)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/student/history/wrong-answers">
            <Button variant="outline">Wrong answers</Button>
          </Link>
          <Link to="/student/history">
            <Button variant="outline">Back to history</Button>
          </Link>
        </div>
      </div>

      {questionsError && (
        <div className="mb-4 p-3 rounded-sm bg-red-50 text-red-700 text-sm">
          {questionsError}
        </div>
      )}

      {questions.length === 0 && !questionsError && (
        <div className="p-6 text-center text-muted-foreground border rounded-sm">
          Could not load the questions for this attempt. They may have been
          removed.
        </div>
      )}

      {questions.map((question, index) => {
        const resultAnswer = result.result?.[question.id];
        if (!resultAnswer) return null;

        return (
          <QuestionReview
            key={question.id}
            question={question}
            resultAnswer={resultAnswer}
            index={index}
          />
        );
      })}
    </div>
  );
}
