import { useState, useEffect } from 'react';
import { Chapter } from '../types/types';
import { getDb } from '@/backend/db';
import { orderBy } from 'cim-cloud';
import { getQuestionEnvironment } from '@/lib/questionEnvironment';

export function useChapters({ subject }: { subject?: string } = {}) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(false);
  const environment = getQuestionEnvironment();

  useEffect(() => {
    if (!subject) {
      setChapters([]);
      setLoading(false);
      return;
    }

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    const getData = async () => {
      const { database, collection, onSnapshot, query, where } =
        await getDb();
      const col = collection(database, 'chapters');
      const q = query(
        col,
        where('subject', '==', subject),
        orderBy('name', 'asc'),
      );

      setLoading(true);
      unsubscribe = onSnapshot(q, (snapshot) => {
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
        setLoading(false);
      });
    };

    getData();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [subject]);

  return { chapters, loading, environment };
}
