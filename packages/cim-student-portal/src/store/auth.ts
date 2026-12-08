import { getAuthClient } from '@/backend/auth';
import { User } from '@/types/user';
import { create } from 'zustand';

interface AuthState {
  user: User | null;
  loading: boolean;
  initAuth: () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (partial: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  loading: true,

  initAuth: async () => {
    try {
      const { auth, onAuthStateChanged } = await getAuthClient();

      onAuthStateChanged(auth, (u) => {
        if (!u) {
          set(() => ({ loading: false, user: null }));
          return;
        }

        u.getIdTokenResult()
          .then((idTokenResult) => {
            set(() => ({
              loading: false,
              user: {
                id: u.uid,
                email: u.email || '',
                name: u.displayName || undefined,
                photoURL: u.photoURL || undefined,
                role: (idTokenResult.claims.role as string) || 'student',
              },
            }));
          })
          .catch((err) => {
            console.error('Failed to get token result', err);
            set(() => ({ loading: false, user: null }));
          });
      });
    } catch (err) {
      console.error('Failed to init auth', err);
      set(() => ({ loading: false, user: null }));
    }
  },

  signInWithEmail: async (email, password) => {
    const { auth, signInWithEmailAndPassword } = await getAuthClient();
    await signInWithEmailAndPassword(auth, email, password);
  },

  // The server creates the profile record together with the account
  signUpWithEmail: async ({ name, email, password }) => {
    const { createAccount } = await getAuthClient();
    await createAccount(name, email, password);
  },

  resetPassword: async (email) => {
    const { auth, sendPasswordResetEmail } = await getAuthClient();
    await sendPasswordResetEmail(auth, email);
  },

  signOut: async () => {
    const { auth, signOut } = await getAuthClient();
    await signOut(auth);
    set(() => ({ user: null }));
  },

  updateUser: (partial) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...partial } : null,
    }));
  },
}));
