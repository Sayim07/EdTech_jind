// Teachers see the courses and test series they made or were added to; the server refuses
// changes to any other. Admins and developers see everything.
import { useAuthStore } from '@/store/auth';

interface Owned {
  ownerId?: string;
  facultyIds?: string[];
}

export const useMine = () => {
  const user = useAuthStore((s) => s.user);
  return <T extends Owned>(list: T[]) =>
    user?.role === 'faculty' ? list.filter((item) => item.ownerId === user.id || item.facultyIds?.includes(user.id)) : list;
};
