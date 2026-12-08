import { getAuthClient } from '@/backend/auth';
import { User } from '@/types/user';
import { create } from 'zustand'
import { isStaff } from '@/lib/panel';
 
interface AuthState {
    user: User | null;
    loading: boolean,
    initAuth: () => void;
    signOut: () => void;
    updateUser: (partial: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
    user: null,
    loading: true,
    initAuth: async () => {
        try {
            const { auth, onAuthStateChanged } = await getAuthClient();

            onAuthStateChanged(auth, (u: any) => {
                if (!u || (auth && !auth.currentUser)) {
                    set(() => ({ loading: false, user: null }))
                    return;
                };

                auth.currentUser?.getIdTokenResult().then((idTokenResult: any) => {
                    // The student site shares this address, so leave a student signed in there
                    if (!isStaff(idTokenResult.claims.role)) {
                        set(() => ({ user: null, loading: false }));
                        return;
                    }
                    const payload = {
                        id: u.uid,
                        email: u.email || '',
                        name: u.displayName || undefined,
                        photoURL: u.photoURL || undefined,
                        role: idTokenResult.claims.role as string,
                        areas: u.areas ?? null,
                    }
                    set(() => ({ user: payload, loading: false }))
                }).catch((err: any) => {
                    console.error('Failed to get token result', err);
                    set(() => ({ loading: false, user: null }));
                });
            });
        } catch (err) {
            console.error('Failed to init auth', err);
            set(() => ({ loading: false, user: null }));
        }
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
}))
