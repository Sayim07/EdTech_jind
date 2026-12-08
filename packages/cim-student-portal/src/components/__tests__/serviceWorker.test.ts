import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type Handler = (event: any) => void;

/** Runs public/sw.js against a pretend browser and network. */
function worker(network: (what: any) => Promise<any>) {
  const handlers: Record<string, Handler> = {};
  const kept = new Map<string, Response>();
  const cache = { put: async (path: string, r: Response) => void kept.set(path, r) };
  const caches = {
    open: async () => cache,
    keys: async () => [],
    match: async (path: string) => kept.get(path)?.clone(),
  };
  const self = {
    addEventListener: (name: string, h: Handler) => void (handlers[name] = h),
    skipWaiting: async () => {},
  };
  new Function('self', 'caches', 'fetch', readFileSync(resolve(__dirname, '../../../public/sw.js'), 'utf8'))(self, caches, network);

  return {
    async install() {
      let done: Promise<unknown> = Promise.resolve();
      handlers.install({ waitUntil: (p: Promise<unknown>) => (done = p) });
      await done;
    },
    open(url = 'https://cimindia.co.in/admin/users') {
      let answer!: Promise<Response>;
      handlers.fetch({ request: { method: 'GET', mode: 'navigate', url }, respondWith: (p: Promise<Response>) => (answer = p) });
      return answer;
    },
    kept,
  };
}

// What the server really does with /offline.html: it redirects, and the answer says so
const redirected = () => ({ ok: true, redirected: true, headers: new Headers({ 'Content-Type': 'text/html' }), blob: async () => 'saved page' });
const down = () => Promise.reject(new TypeError('Failed to fetch'));

describe('offline script', () => {
  it('never keeps a redirected answer, which a browser refuses to show', async () => {
    let online = true;
    const sw = worker(async () => (online ? redirected() : down()));
    await sw.install();
    online = false;
    const page = await sw.open();
    expect(page.redirected).toBe(false);
    expect(await page.text()).toBe('saved page');
  });

  it('tries once more when the connection drops for a moment', async () => {
    let calls = 0;
    const sw = worker(async () => (++calls === 1 ? down() : new Response('live page')));
    expect(await (await sw.open()).text()).toBe('live page');
  });

  it('still answers when nothing was saved', async () => {
    const page = await worker(down).open();
    expect(page.status).toBe(503);
  });
});
