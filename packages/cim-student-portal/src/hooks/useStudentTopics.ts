import { useEffect, useState } from 'react';
import { Topic } from '@/types/types';
import { getDb } from '@/backend/db';
import { getQuestionEnvironment } from '@/lib/questionEnvironment';

export function useStudentTopics({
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

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const { database, collection, getDocs, query, where, orderBy } =
          await getDb();
        const col = collection(database, 'topics');
        const snapshot = await getDocs(
          query(
            col,
            where('subject', '==', subject),
            where('chapter', '==', chapter),
            orderBy('name', 'asc'),
          ),
        );
        if (cancelled) return;
        setTopics(
          snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id,
          })) as Topic[],
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [subject, chapter]);

  return { topics, loading, environment };
}
