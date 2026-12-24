/** The service worker (web/public/sw.js) in a fake scope: what it keeps, and what it must not. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const ORIGIN = 'https://wf.test';
const SOURCE = readFileSync(resolve(import.meta.dirname, '../../public/sw.js'), 'utf8');

/** One cache in insertion order, as browsers keep it: a put replaces the entry at the end */
function fakeCache(net: (r: Request) => Promise<Response>) {
  const entries = new Map<string, Response>();
  const at = (k: Request | string) => new URL(typeof k === 'string' ? k : k.url, ORIGIN).href;
  const put = async (k: Request | string, r: Response) => {
    entries.delete(at(k));
    entries.set(at(k), r);
  };
  return {
    match: async (k: Request | string) => entries.get(at(k))?.clone(),
    put,
    delete: async (k: Request | string) => entries.delete(at(k)),
    keys: async () => [...entries.keys()].map((u) => new Request(u)),
    add: async (k: string) => put(k, await net(new Request(at(k)))),
  };
}
type FakeCache = ReturnType<typeof fakeCache>;

/** sw.js in a scope of its own, on a network the test decides */
function worker() {
  const net = { answer: (_: Request): Promise<Response> => Promise.reject(new TypeError('offline')) };
  const ask = (r: Request) => net.answer(r);
  const stores = new Map<string, FakeCache>();
  const caches = {
    open: async (n: string) => {
      if (!stores.has(n)) stores.set(n, fakeCache(ask));
      return stores.get(n) as FakeCache;
    },
    delete: async (n: string) => stores.delete(n),
  };
  // biome-ignore lint/suspicious/noExplicitAny: the worker's events
  const on: Record<string, (e: any) => void> = {};
  const self = {
    addEventListener: (n: string, f: (e: unknown) => void) => {
      on[n] = f;
    },
    location: { origin: ORIGIN },
    skipWaiting() {},
    clients: {},
  };
  new Function('self', 'caches', 'fetch', SOURCE)(self, caches, ask);
  const tell = async (data: unknown) => {
    const waits: Promise<unknown>[] = [];
    on.message?.({ data, ports: [], waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  const send = (path: string, mode = 'cors') => {
    const waits: Promise<unknown>[] = [];
    const given: Promise<Response>[] = [];
    const request = new Request(ORIGIN + path);
    Object.defineProperty(request, 'mode', { value: mode });
    on.fetch?.({
      request,
      respondWith: (p: Promise<Response>) => {
        given.push(p);
      },
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    const [answer] = given;
    // What an answer sets off is waited for too
    const settled = async (seen = -1): Promise<void> => {
      await answer?.catch(() => {});
      const { length } = waits;
      await Promise.allSettled(waits);
      if (length !== seen) await settled(length);
    };
    return { answer: answer ?? ask(request), settled };
  };
  const get = async (path: string, mode?: string) => {
    const { answer, settled } = send(path, mode);
    const res = await answer;
    const text = await res.text();
    await settled();
    return text;
  };
  return { net, caches, send, get, tell };
}
const ok = (text: string, type = 'text/html') =>
  Promise.resolve(new Response(text, { headers: { 'content-type': type } }));
const offline = () => Promise.reject(new TypeError('offline'));

describe('the service worker', () => {
  it('control: answers offline with what it kept', async () => {
    const w = worker();
    w.net.answer = () => ok('app');
    await w.get('/', 'navigate');
    w.net.answer = offline;
    expect(await w.get('/station/edsb', 'navigate')).toBe('app');
  });

  it('keeps the app when a page is not found', async () => {
    const w = worker();
    w.net.answer = () => ok('app');
    await w.get('/', 'navigate');
    // meta.rs: an unknown station is the app with a 404
    w.net.answer = async () => new Response('app', { status: 404 });
    await w.get('/station/gone', 'navigate');
    w.net.answer = offline;
    expect(await w.get('/', 'navigate')).toBe('app');
  });

  it('keeps no other file as the app', async () => {
    const w = worker();
    w.net.answer = () => ok('app');
    await w.get('/', 'navigate');
    w.net.answer = () => ok('<svg/>', 'image/svg+xml');
    await w.get('/favicon.svg', 'navigate');
    w.net.answer = offline;
    expect(await w.get('/', 'navigate')).toBe('app');
  });

  it('keeps the old answer when the connection drops within the new one', async () => {
    const w = worker();
    w.net.answer = () => ok('{"kn":12}', 'application/json');
    await w.get('/api/stations/edsb');
    w.net.answer = async () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(new TextEncoder().encode('{"k'));
            c.error(new TypeError('network error'));
          },
        }),
      );
    await w.get('/api/stations/edsb').catch(() => {});
    await new Promise((r) => setTimeout(r, 20));
    w.net.answer = offline;
    expect(await w.get('/api/stations/edsb')).toBe('{"kn":12}');
  });

  it('answers with what it kept when the new answer stalls after its headers', async () => {
    const w = worker();
    w.net.answer = () => ok('{"kn":12}', 'application/json');
    await w.get('/api/stations/edsb');
    vi.useFakeTimers();
    w.net.answer = async () => new Response(new ReadableStream({ start: (c) => c.enqueue(new Uint8Array([123])) }));
    const text = w.send('/api/stations/edsb').answer.then((r) => r.text());
    await vi.advanceTimersByTimeAsync(8_000);
    vi.useRealTimers();
    expect(await text).toBe('{"kn":12}');
  });

  it('keeps a built file every load uses, however many deploys came since', async () => {
    const w = worker();
    w.net.answer = (r) => ok(new URL(r.url).pathname, 'text/javascript');
    for (let deploy = 0; deploy < 8; deploy++) {
      await w.get('/assets/vendor-same.js');
      for (let i = 0; i < 25; i++) await w.get(`/assets/chunk${i}-${deploy}.js`);
      const c = await w.caches.open('wf-shell-v1');
      expect(await c.match('/assets/vendor-same.js'), `after deploy ${deploy}`).toBeDefined();
    }
  });

  it('keeps no page of the app as a script', async () => {
    const w = worker();
    // spa.rs answers a chunk of another build with index.html and 200
    w.net.answer = () => ok('<!doctype html>');
    await w.get('/assets/station-old.js');
    w.net.answer = () => ok('export {}', 'text/javascript');
    expect(await w.get('/assets/station-old.js')).toBe('export {}');
  });

  it('keeps nothing that was asked before the account signed out', async () => {
    const w = worker();
    w.net.answer = () => ok('[1]', 'application/json');
    await w.get('/api/favorites');
    const arrive: ((r: Response) => void)[] = [];
    w.net.answer = () => new Promise((r) => arrive.push(r));
    const { settled } = w.send('/api/me');
    await w.tell({ forget: true });
    arrive[0](new Response('{"name":"A"}'));
    await settled();
    const c = await w.caches.open('wf-data-v1');
    expect(await c.keys()).toEqual([]);
    // What is asked after it, by the next account, is kept
    w.net.answer = () => ok('{"name":"B"}', 'application/json');
    await w.get('/api/me');
    expect(await (await w.caches.open('wf-data-v1')).keys()).toHaveLength(1);
  });
});
