import { useMutation } from '@tanstack/react-query';
import { getAuthClient } from '@/backend/auth';
import { canEnter, type Panel } from '@/lib/panel';

interface Credentials {
  email: string;
  password: string;
}

export function useLoginMutation(panel: Panel) {
  return useMutation({
    mutationKey: ['authenticate_user'],
    mutationFn: async (data: Credentials) => {
      const { auth, signInWithEmailAndPassword, signOut } = await getAuthClient();

      const credential = await signInWithEmailAndPassword(auth, data.email, data.password);
      const { claims } = await credential.user.getIdTokenResult(true);

      if (!canEnter(claims.role, panel)) {
        await signOut(auth);
        throw new Error(`This account cannot open the ${panel} area.`);
      }

      return credential;
    },
  });
}
