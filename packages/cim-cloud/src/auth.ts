// Logins. The password is turned into a key here, in the browser; only the key is sent.
import { CloudError, get, post, saveToken, token } from './http';

export type Role = 'student' | 'parent' | 'faculty' | 'admin' | 'developer';

interface AccountData {
  verified?: boolean;
  /** A new account that has not confirmed its email yet */
  mustVerify?: boolean;
  refCode?: string | null;
  phone?: string | null;
  /** Teachers only: the areas switched on for them; null means all */
  areas?: string[] | null;
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  role: Role;
}

export interface User extends AccountData {
  getIdToken: (refresh?: boolean) => Promise<string>;
  getIdTokenResult: (refresh?: boolean) => Promise<{ claims: { role: Role } }>;
}

const toUser = (data: AccountData): User => ({
  ...data,
  getIdToken: async () => token() ?? '',
  getIdTokenResult: async () => ({ claims: { role: data.role } }),
});

export const auth: { currentUser: User | null } = { currentUser: null };

type Listener = (user: User | null) => void;
const listeners = new Set<Listener>();

function publish(data: AccountData | null) {
  auth.currentUser = data ? toUser(data) : null;
  listeners.forEach((l) => l(auth.currentUser));
}

let loading: Promise<void> | null = null;

/** Checks the saved session once per page load. */
function ready() {
  loading ??= (async () => {
    if (!token()) return;
    try {
      const { user } = await get<{ user: AccountData | null }>('/auth/me');
      if (!user) saveToken(null);
      auth.currentUser = user ? toUser(user) : null;
    } catch {
      auth.currentUser = null;
    }
  })();
  return loading;
}

export function onAuthStateChanged(_auth: unknown, listener: Listener) {
  let active = true;
  ready().then(() => {
    if (!active) return;
    listeners.add(listener);
    listener(auth.currentUser);
  });
  return () => {
    active = false;
    listeners.delete(listener);
  };
}

// Logging in or out in another tab applies here too
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== 'cimindia:token') return;
    loading = null;
    ready().then(() => listeners.forEach((l) => l(auth.currentUser)));
  });
}

const encoder = new TextEncoder();

/** PBKDF2 with the email as salt. Slow on purpose, so stolen records are expensive to guess. */
export async function passwordKey(email: string, password: string): Promise<string> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(`cimindia:${email.trim().toLowerCase()}`), iterations: 210_000 },
    material,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newPassword(email: string, password: string) {
  if (password.length < 8) throw new CloudError('Use at least 8 characters for the password.', 'auth/weak-password', 400);
  return passwordKey(email, password);
}

async function begin(path: string, body: unknown) {
  const res = await post<{ token: string; user: AccountData }>(path, body);
  saveToken(res.token);
  loading = Promise.resolve();
  publish(res.user);
  return { user: auth.currentUser as User };
}

export async function signInWithEmailAndPassword(_auth: unknown, email: string, password: string) {
  return begin('/auth/login', { email, key: await passwordKey(email, password) });
}

export async function createAccount(name: string, email: string, password: string, role: 'student' | 'parent' = 'student') {
  return begin('/auth/sign-up', { name, email, role, key: await newPassword(email, password) });
}

/** Log in or sign up with the token from Google's button. */
export const signInWithGoogle = (credential: string) => begin('/auth/google', { credential });

export interface Device {
  id: string;
  device: string;
  since: number;
  current: boolean;
}

export const sendVerification = () => post('/auth/verify/send');
export const verifyEmail = (verifyToken: string) => post('/auth/verify', { token: verifyToken });
export const listDevices = async () => (await get<{ sessions: Device[] }>('/auth/sessions')).sessions;
export const endDevice = (id: string) => post('/auth/sessions/end', { id });

export async function deleteAccount(email: string, password: string) {
  await post('/auth/delete', { key: await passwordKey(email, password) });
  saveToken(null);
  publish(null);
}

export async function deleteAccountWithGoogle(credential: string) {
  await post('/auth/delete', { credential });
  saveToken(null);
  publish(null);
}

export async function sendPasswordResetEmail(_auth: unknown, email: string) {
  await post('/auth/forgot', { email });
}

export async function confirmPasswordReset(email: string, resetToken: string, password: string) {
  return begin('/auth/reset', { token: resetToken, key: await newPassword(email, password) });
}

export async function updateProfile(_user: unknown, changes: { displayName?: string; photoURL?: string }) {
  const { user } = await post<{ user: AccountData }>('/auth/account', changes);
  publish(user);
}

export async function signOut(_auth?: unknown) {
  await post('/auth/logout').catch(() => {});
  saveToken(null);
  publish(null);
}
