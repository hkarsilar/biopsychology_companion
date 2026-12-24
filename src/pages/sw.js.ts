import type { APIRoute } from 'astro';

/**
 * The service worker, written out at build time so that every build gets its own cache name.
 *
 * What it does, and deliberately no more: pages you have opened stay readable when the
 * connection goes. The network always wins when it answers, so a new deploy is never hidden
 * behind an old cache, and nothing is stored anywhere but your own browser.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');
/** One cache per build, so an old one is thrown away on the first visit after a deploy */
const VERSION = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

export const GET: APIRoute = () => {
  const body = /* js */ `
/* NeuroCapybara offline helper. Built ${VERSION}. */
const BASE = ${JSON.stringify(`${BASE}/`)};
const VERSION = ${JSON.stringify(VERSION)};
const PAGES = 'pages-' + VERSION;
const FILES = 'files-' + VERSION;
const OFFLINE = BASE + 'offline/';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, BASE])).catch(() => undefined).then(() => self.skipWaiting()));
});

/* Cache storage belongs to the whole origin, and hkarsilar.github.io carries other projects too.
   Only this site's own caches from older builds are thrown away. */
const mine = (n) => (n.startsWith('pages-') || n.startsWith('files-')) && !n.endsWith(VERSION);

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(mine).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Put a copy away, and keep the number of pages sane on a small phone.
    The copy has to be cloned before the page starts reading the original. */
async function keep(name, request, copy) {
  const cache = await caches.open(name);
  await cache.put(request, copy);
  if (name !== PAGES) return;
  const keys = await cache.keys();
  if (keys.length > 120) await Promise.all(keys.slice(0, keys.length - 120).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (e) => {
  const request = e.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;

  // A page: ask the network first, so a new version is never hidden behind an old copy.
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((res) => {
          // The worker may be stopped as soon as the page has its answer, so the write is
          // tied to the event: without this a page you just opened may not be there offline.
          if (res.ok && res.type === 'basic') e.waitUntil(keep(PAGES, request, res.clone()));
          return res;
        })
        .catch(async () => (await caches.match(request)) ?? (await caches.match(OFFLINE)) ?? Response.error()),
    );
    return;
  }

  // A file that belongs to a build: serve the copy at once, and fetch a fresh one for next time.
  e.respondWith(
    caches.match(request).then((hit) => {
      const live = fetch(request)
        .then((res) => {
          if (res.ok && res.type === 'basic') e.waitUntil(keep(FILES, request, res.clone()));
          return res;
        })
        .catch(() => hit ?? Response.error());
      // When the copy is served at once, the fresh fetch still has to finish on its own.
      if (hit) e.waitUntil(live.catch(() => undefined));
      return hit ?? live;
    }),
  );
});
`.trim();
  return new Response(body, {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Service-Worker-Allowed': `${BASE}/`,
      'Cache-Control': 'no-cache',
    },
  });
};
