import { getDb } from '@/backend/db';
import { useAuthStore } from '@/store/auth';
import { UserProfile } from '@/types/user';
import { useQuery } from '@tanstack/react-query';

async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const { database, doc, getDoc } = await getDb();
  const snapshot = await getDoc(doc(database, 'users', userId));

  if (!snapshot.exists()) return null;

  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: data.name ?? '',
    email: data.email ?? '',
    photoURL: data.photoURL,
    school: data.school,
    dateOfBirth: data.dateOfBirth,
    targetExams: data.targetExams ?? [],
    updatedAt: data.updatedAt,
    createdAt: data.createdAt,
  };
}

export function useUserProfile() {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ['user_profile', user?.id],
    queryFn: () => getUserProfile(user!.id),
    enabled: !!user?.id,
  });
}
