import { useMutation } from '@tanstack/react-query';
import { getDb } from '@/backend/db';

export function deleteTopicMutation(callback?: () => void) {
  const mutation = useMutation({
    mutationKey: ['delete_topics'],
    mutationFn: async (id: string) => {
      const { database, collection, deleteDoc, doc } = await getDb();

      const col = collection(database, 'topics');
      const topicDoc = doc(col, id);

      await deleteDoc(topicDoc);
      if (callback) callback();
    },
  });

  return mutation;
}
