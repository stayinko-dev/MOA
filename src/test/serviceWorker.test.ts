import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const workerSource = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');

function createWorker(fetchImpl: typeof fetch) {
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const records = new Map<string, Response>();
  const cache = {
    add: vi.fn(async (request: Request) => { records.set(new URL(request.url).pathname, new Response('cached shell')); }),
    put: vi.fn(async (request: Request | string, response: Response) => {
      records.set(typeof request === 'string' ? request : new URL(request.url).pathname, response.clone());
    }),
    match: vi.fn(async (request: Request | string) => records.get(typeof request === 'string' ? request : new URL(request.url).pathname)?.clone()),
  };
  const self = {
    location: { origin: 'https://stayinko-dev.github.io' },
    registration: { scope: 'https://stayinko-dev.github.io/MOA/' },
    clients: { claim: vi.fn(async () => undefined) },
    skipWaiting: vi.fn(async () => undefined),
    addEventListener: vi.fn((type: string, listener: (event: Record<string, unknown>) => void) => handlers.set(type, listener)),
  };
  class RelativeRequest extends Request {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, self.location.origin).toString() : input, init);
    }
  }
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ['moa-app-shell-v1']),
    delete: vi.fn(async () => true),
    match: cache.match,
  };

  runInNewContext(workerSource, { self, caches, fetch: fetchImpl, Request: RelativeRequest, Response, URL });
  return { handlers, records, cache, caches, self };
}

describe('MOA service worker', () => {
  it('pre-caches the GitHub Pages app root during installation', async () => {
    const worker = createWorker(vi.fn());
    let installPromise: Promise<void> | undefined;
    worker.handlers.get('install')?.({ waitUntil: (promise: Promise<void>) => { installPromise = promise; } });

    await installPromise;

    expect(worker.caches.open).toHaveBeenCalledWith('moa-app-shell-v1');
    expect(worker.records.get('/MOA/')).toBeInstanceOf(Response);
    expect(worker.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it('serves the cached app root when a page navigation fails offline', async () => {
    const networkFetch = vi.fn(async () => new Response('cached shell'));
    const worker = createWorker(networkFetch as typeof fetch);
    let installPromise: Promise<void> | undefined;
    worker.handlers.get('install')?.({ waitUntil: (promise: Promise<void>) => { installPromise = promise; } });
    await installPromise;
    networkFetch.mockRejectedValueOnce(new TypeError('network offline'));

    const event: { request: object; respondWith: (response: Promise<Response>) => void } = {
      request: { method: 'GET', url: 'https://stayinko-dev.github.io/MOA/profile', mode: 'navigate', destination: 'document' },
      respondWith: (response) => { eventResponse = response; },
    };
    let eventResponse: Promise<Response> | undefined;
    worker.handlers.get('fetch')?.(event);

    await expect(eventResponse).resolves.toBeInstanceOf(Response);
    await expect(eventResponse?.then((response) => response.text())).resolves.toBe('cached shell');
  });
});
