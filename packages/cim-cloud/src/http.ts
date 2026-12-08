/// <reference types="vite/client" />
// Talking to the CIM India API (a Cloudflare Worker).

export const API: string =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8787/api' : '/api');

/** True on a developer's own computer, where camera checks and payments can be simulated. */
export const isLocal = typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);

export class CloudError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'CloudError';
    this.code = code;
    this.status = status;
  }
}

const TOKEN_KEY = 'cimindia:token';

export const readToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const saveToken = (token: string | null) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage can be blocked; the session then lasts until the page closes */
  }
  memoryToken = token;
};

let memoryToken: string | null = null;
export const token = () => memoryToken ?? readToken();

export async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const t = token();
  if (t) headers.set('Authorization', `Bearer ${t}`);

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, headers });
  } catch {
    throw new CloudError('Could not reach the server. Check your connection.', 'auth/network-request-failed', 0);
  }
  if (!res.ok) {
    const info = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new CloudError(info.error || `Request failed (${res.status})`, info.code || 'internal', res.status);
  }
  return res;
}

export async function post<T = unknown>(path: string, body: unknown = {}): Promise<T> {
  const res = await send(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json() as Promise<T>;
}

export async function get<T = unknown>(path: string): Promise<T> {
  return (await send(path)).json() as Promise<T>;
}
