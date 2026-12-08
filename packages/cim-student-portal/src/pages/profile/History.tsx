import { Link } from 'react-router';
import { Button, CimLoader } from 'cim-atoms';
import { useExamResults } from '@/hooks/useExamResults';
import { ExamResultDoc } from '@/types/result';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function questionCount(result: ExamResultDoc) {
  if (result.result && Object.keys(result.result).length > 0) {
    return Object.keys(result.result).length;
  }
  if (result.answers) return Object.keys(result.answers).length;
  return 0;
}

export default function History() {
  const { results, loading, error } = useExamResults();

  if (loading) return <CimLoader fullPage />;

  return (
    <div className="mt-4 max-w-6xl mx-auto pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold">Exam History</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review past attempts and see where you went wrong
          </p>
        </div>
        <Link to="/student/history/wrong-answers">
          <Button variant="outline">Review wrong answers</Button>
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-sm bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      {!error && results.length === 0 && (
        <div className="p-8 text-center text-muted-foreground border rounded-sm">
          No exam attempts yet. Start a mock from the home page.
        </div>
      )}

      <div className="space-y-3">
        {results.map((item) => (
          <ResultCard result={item} key={item.id} />
        ))}
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: ExamResultDoc }) {
  const total = questionCount(result);

  return (
    <Link
      to={`/student/history/${result.id}`}
      className="block bg-muted hover:bg-accent transition-colors rounded p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">{result.chapter || 'Exam'}</div>
          <div className="text-sm text-muted-foreground mt-0.5">
            {result.difficulty ? `${result.difficulty} · ` : ''}
            {formatDate(result.createdAt)}
          </div>
        </div>
        <div className="text-right">
          <div className="font-bold text-lg">
            {result.score}/{total}
          </div>
          <div className="text-xs text-muted-foreground">View details →</div>
        </div>
      </div>
    </Link>
  );
}
