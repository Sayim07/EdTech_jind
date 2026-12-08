import { useEffect, useState } from 'react';
import { getDb } from '@/backend/db';
import { useAuthStore } from '@/store/auth';
import { ExamResultDoc } from '@/types/result';

export function useExamResult(resultId?: string) {
  const { user } = useAuthStore();
  const [result, setResult] = useState<ExamResultDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !resultId) {
      setResult(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const { database, doc, getDoc } = await getDb();
        const snapshot = await getDoc(doc(database, 'results', resultId));

        if (cancelled) return;

        if (!snapshot.exists()) {
          setResult(null);
          setError('Result not found');
          return;
        }

        const data = { ...snapshot.data(), id: snapshot.id } as ExamResultDoc;
        if (data.userId !== user.id) {
          setResult(null);
          setError('You do not have access to this result');
          return;
        }

        setResult(data);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load result',
        );
        setResult(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, resultId]);

  return { result, loading, error };
}
