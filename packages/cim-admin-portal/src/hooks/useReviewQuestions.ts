import { useState, useEffect } from 'react';
import { Question } from '../types/types';
import { getDb } from '@/backend/db';

export function useReviewQuestions({
  subject,
  chapter,
  topic,
}: {
  subject?: string;
  chapter?: string;
  topic?: string;
} = {}) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    const getData = async () => {
      setLoading(true);
      const { database, query, where, collection, onSnapshot } =
        await getDb();

      const col = collection(database, 'questions');
      const constraints = [where('isForReview', '==', true)];

      if (subject) constraints.push(where('subject', '==', subject));
      if (chapter) constraints.push(where('chapter', '==', chapter));
      if (topic) constraints.push(where('topic', '==', topic));

      const q = query(col, ...constraints);

      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          if (cancelled) return;
          setQuestions(
            snapshot.docs.map((item) => ({
              ...item.data(),
              id: item.id,
            })) as Question[],
          );
          setLoading(false);
        },
        () => {
          if (cancelled) return;
          setQuestions([]);
          setLoading(false);
        },
      );
    };

    getData();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [subject, chapter, topic]);

  return { questions, loading };
}
