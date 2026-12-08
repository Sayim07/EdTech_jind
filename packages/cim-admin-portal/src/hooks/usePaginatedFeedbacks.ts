import { getDb } from '@/backend/db';
import { useEffect, useState } from 'react';

export interface Feedback {
  id: string;
  questionId: string;
  resolved: boolean;
  createdAt: number;
  updatedAt: number;
  email: string;
  feedback: string;
  name?: string;
  subject?: string;
  chapter?: string;
}

export enum FeedbackStatus {
  Unresolved = 'unresolved',
  All = 'all',
}

export default function usePaginatedFeedbacks(resolved: boolean) {
  const [items, setItems] = useState<Feedback[]>([]);
  const [hasNext, setHasNext] = useState(true);
  const [lastItem, setLastItem] = useState<Feedback | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingNextPage, setLoadingNextPage] = useState(false);

  const refresh = async () => {
    const { database, collection, getDocs, limit, orderBy, query, where } =
      await getDb();

    const colRef = collection(database, 'feedbacks');
    setLoading(true);
    setLoadingNextPage(true);
    const q = query(
      colRef,
      where('resolved', '==', resolved),
      orderBy('createdAt', 'desc'),
      limit(10),
    );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }));
    setItems(docs as unknown as Feedback[]);
    setLastItem(docs[docs.length - 1] as Feedback);
    setHasNext(docs.length >= 10);

    setLoading(true);
    setLoadingNextPage(true);
  };

  const fetchNextPage = async () => {
    const {
      database,
      collection,
      getDocs,
      limit,
      orderBy,
      query,
      startAfter,
      where,
    } = await getDb();

    setLoadingNextPage(true);
    if (!lastItem) return;
    const colRef = collection(database, 'feedbacks');
    const q = query(
      colRef,
      where('resolved', '==', resolved),
      orderBy('createdAt', 'desc'),
      startAfter(lastItem),
      limit(10),
    );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    })) as unknown as Feedback[];
    setItems((prev) => [...prev, ...docs]);
    setLastItem(docs[docs.length - 1] as Feedback);
    setHasNext(docs.length >= 10);
  };

  useEffect(() => {
    refresh();
  }, [resolved]);

  return {
    items,
    loading,
    loadingNextPage,
    hasNext,
    fetchNextPage,
    refresh,
  };
}
