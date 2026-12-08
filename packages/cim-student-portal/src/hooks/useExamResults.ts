import { useEffect, useState } from 'react';
import { getDb } from '@/backend/db';
import { useAuthStore } from '@/store/auth';
import { ExamResultDoc } from '@/types/result';

export function useExamResults() {
  const { user } = useAuthStore();
  const [results, setResults] = useState<ExamResultDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const { database, collection, query, where, getDocs, orderBy } =
          await getDb();

        const resultsCol = collection(database, 'results');
        const q = query(
          resultsCol,
          where('userId', '==', user.id),
          orderBy('createdAt', 'desc'),
        );

        const snapshot = await getDocs(q);
        if (cancelled) return;

        setResults(
          snapshot.docs.map(
            (item) =>
              ({
                ...item.data(),
                id: item.id,
              }) as ExamResultDoc,
          ),
        );
      } catch (err) {
        if (cancelled) return;
        // Fallback without orderBy if composite index is missing
        try {
          const { database, collection, query, where, getDocs } =
            await getDb();
          const resultsCol = collection(database, 'results');
          const q = query(resultsCol, where('userId', '==', user.id));
          const snapshot = await getDocs(q);
          if (cancelled) return;

          const items = snapshot.docs.map(
            (item) =>
              ({
                ...item.data(),
                id: item.id,
              }) as ExamResultDoc,
          );
          items.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
          setResults(items);
        } catch (fallbackErr) {
          if (cancelled) return;
          setError(
            fallbackErr instanceof Error
              ? fallbackErr.message
              : 'Failed to load history',
          );
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  return { results, loading, error };
}
