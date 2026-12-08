import { useState, useEffect } from 'react';
import { Question } from '../types/types';
import { getDb } from '@/backend/db';

export function useQuestions({
  subject,
  chapter,
  topic,
}: {
  subject?: string;
  chapter?: string;
  topic?: string;
}) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!subject || !topic || !chapter) return;

    const getData = async () => {
      setLoading(true);
      const { database, query, where, collection, onSnapshot } =
        await getDb();

      const col = collection(database, 'questions');
      const q = query(
        col,
        where('subject', '==', subject),
        where('chapter', '==', chapter),
        where('topic', '==', topic),
      );

      onSnapshot(q, (snapshot) => {
        const topicSnapshots = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
        }));

        setQuestions(topicSnapshots as Question[]);
        setLoading(false);
      });
    };

    getData();
  }, [subject, chapter, topic]);

  return { questions, loading };
}
