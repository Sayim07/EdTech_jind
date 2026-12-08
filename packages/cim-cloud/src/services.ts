// Files and server functions.
import { API, post, send } from './http';

export const storage = { kind: 'storage' as const };

export interface FileRef {
  path: string;
}

export const ref = (_storage: unknown, path: string): FileRef => ({ path });

const urlPath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export async function uploadBytes(target: FileRef, blob: Blob, meta?: { contentType?: string; cacheControl?: string }) {
  await send(`/files/${urlPath(target.path)}`, {
    method: 'PUT',
    headers: { 'Content-Type': meta?.contentType || blob.type || 'application/octet-stream' },
    body: blob,
  });
}

/** Covers and profile photos have permanent addresses; everything else gets a one-hour link. */
export async function getDownloadURL(target: FileRef): Promise<string> {
  if (/^(course-covers|profiles)\//.test(target.path)) return `${API}/files/${urlPath(target.path)}`;
  return (await post<{ url: string }>('/files-url', { path: target.path })).url;
}

export async function getBytes(target: FileRef): Promise<ArrayBuffer> {
  return (await send(`/files/${urlPath(target.path)}`)).arrayBuffer();
}

export async function deleteObject(target: FileRef) {
  await send(`/files/${urlPath(target.path)}`, { method: 'DELETE' });
}

export const functions = { kind: 'functions' as const };

/* eslint-disable @typescript-eslint/no-explicit-any */
export function httpsCallable<Input = any, Output = any>(_functions: unknown, name: string) {
  return (data?: Input) => post<{ data: Output }>(`/fn/${name}`, { data: data ?? {} });
}

/** Calls a server function and returns its result. */
export async function rpc<T = unknown>(name: string, data: unknown = {}): Promise<T> {
  return (await post<{ data: T }>(`/fn/${name}`, { data })).data;
}
