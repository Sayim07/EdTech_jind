import { useMutation } from '@tanstack/react-query';
import { getDb } from '@/backend/db';

export function deleteChapterMutation(callback?: () => void) {
  const mutation = useMutation({
    mutationKey: ['delete_chapter'],
    mutationFn: async (id: string) => {
      const { collection, database, doc, deleteDoc } = await getDb();

      const col = collection(database, 'chapters');
      const chapterDoc = doc(col, id);

      await deleteDoc(chapterDoc);
      if (callback) callback();
    },
  });

  return mutation;
}
