import { useState, useEffect } from 'react';
import { Topic } from '../types/types';
import { getDb } from '@/backend/db';
import { orderBy } from 'cim-cloud';
import { getQuestionEnvironment } from '@/lib/questionEnvironment';

export function useTopics({
  subject,
  chapter,
}: {
  subject?: string;
  chapter?: string;
}) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(false);
  const environment = getQuestionEnvironment();

  useEffect(() => {
    if (!subject || !chapter) {
      setTopics([]);
      setLoading(false);
      return;
    }

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    const getData = async () => {
      const { collection, onSnapshot, query, where, database } =
        await getDb();

      const col = collection(database, 'topics');
      const q = query(
        col,
        where('subject', '==', subject),
        where('chapter', '==', chapter),
        orderBy('name', 'asc'),
      );

      setLoading(true);
      unsubscribe = onSnapshot(q, (snapshot) => {
        if (cancelled) return;

        setTopics(
          snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id,
          })) as Topic[],
        );
        setLoading(false);
      });
    };

    getData();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [subject, chapter]);

  return { topics, loading, environment };
}
