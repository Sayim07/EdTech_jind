import { useEffect, useState } from 'react';
import { Chapter } from '@/types/types';
import { getDb } from '@/backend/db';
import { getQuestionEnvironment } from '@/lib/questionEnvironment';

export function useStudentChapters({ subject }: { subject?: string } = {}) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(false);
  const environment = getQuestionEnvironment();

  useEffect(() => {
    if (!subject) {
      setChapters([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const { database, collection, getDocs, query, where, orderBy } =
          await getDb();
        const col = collection(database, 'chapters');
        const snapshot = await getDocs(
          query(col, where('subject', '==', subject), orderBy('name', 'asc')),
        );
        if (cancelled) return;
        setChapters(
          snapshot.docs.map(
            (item) =>
              ({
                ...item.data(),
                id: item.id,
              }) as Chapter,
          ),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [subject]);

  return { chapters, loading, environment };
}
