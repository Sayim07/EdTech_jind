import { useQuery } from '@tanstack/react-query';
import { homeContent, type HomeContent } from 'cim-atoms';
import { getDb } from '@/backend/db';

/** The admin's banners and details; the usual wording until they load, or if they cannot. */
export function useHomeContent(): HomeContent {
  const { data } = useQuery({
    queryKey: ['home-content'],
    staleTime: 60_000,
    queryFn: async () => {
      const { database, doc, getDoc } = await getDb();
      return homeContent((await getDoc(doc(database, 'settings', 'home'))).data() as Partial<HomeContent> | undefined);
    },
  });
  return data ?? homeContent();
}
