import { useEffect, useMemo, useState } from 'react';
import { getDb } from '@/backend/db';
import { Question } from '@/types/types';

const CHUNK_SIZE = 30;

async function fetchQuestionChunk(ids: string[]): Promise<Question[]> {
  if (ids.length === 0) return [];

  const { database, collection, query, where, getDocs, documentId } =
    await getDb();
  const col = collection(database, 'questions');
  const q = query(col, where(documentId(), 'in', ids));
  const snapshot = await getDocs(q);

  return snapshot.docs.map(
    (item) =>
      ({
        ...item.data(),
        id: item.id,
      }) as Question,
  );
}

export function useQuestionsByIds(questionIds: string[]) {
  const stableIds = useMemo(() => {
    const unique = Array.from(new Set(questionIds.filter(Boolean)));
    unique.sort();
    return unique;
  }, [questionIds]);

  const idsKey = stableIds.join(',');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stableIds.length === 0) {
      setQuestions([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const chunks: string[][] = [];
        for (let i = 0; i < stableIds.length; i += CHUNK_SIZE) {
          chunks.push(stableIds.slice(i, i + CHUNK_SIZE));
        }

        const results = await Promise.all(
          chunks.map((chunk) => fetchQuestionChunk(chunk)),
        );
        if (cancelled) return;

        const byId = new Map<string, Question>();
        results.flat().forEach((q) => byId.set(q.id, q));

        // Preserve requested order
        setQuestions(
          stableIds
            .map((id) => byId.get(id))
            .filter((q): q is Question => Boolean(q)),
        );
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load questions',
        );
        setQuestions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // idsKey captures stableIds content
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  return { questions, loading, error };
}
