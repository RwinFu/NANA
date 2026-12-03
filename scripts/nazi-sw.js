// The NAZI edition's service worker: after the first visit, the house opens without internet.
//
// scripts/build-nazi.mjs copies this file to dist-nazi/sw.js and fills in the two placeholders below: the
// list of every file the site is made of, and a version (a hash of all of them). It is served from
// /NANA/NAZI/sw.js, so its scope is /NANA/NAZI/ -- the house and its guest page, nothing else on the site.
//
//   * install:  everything is put in one cache. Most of it is already in the browser's HTTP cache from the
//               visit that registered the worker (the page preloads its photos), so this costs little;
//   * pages:    network first, so a new deploy shows up at once -- the cached copy when there is no network
//               (or it takes longer than a few seconds, as on a train);
//   * the rest: cache first. Bundles are content-hashed and the photos never change, and a new build gets
//               a new version, i.e. a new cache, and the old one is deleted when the new worker takes over;
//   * the clip: a <video> asks for byte ranges, and Safari will not play a 200 answer to a range request,
//               so ranges are cut out of the cached file and answered with a proper 206.
const VERSION = '__NAZI_VERSION__';
const FILES = __NAZI_FILES__;
const CACHE = `nazi-house-${VERSION}`;
const NETWORK_WAIT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // One by one rather than addAll: one file failing (a flaky connection) must not throw the rest away.
    await Promise.all(FILES.map(async (file) => {
      const url = new URL(file, self.registration.scope).href;
      if (await cache.match(url)) return;
      try {
        const response = await fetch(url);
        if (response.ok && response.status === 200) await cache.put(url, response);
      } catch {
        /* fetched again, and cached, the next time the page asks for it */
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('nazi-house-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (request.headers.has('range')) event.respondWith(range(request));
  else event.respondWith(file(request));
});

async function page(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request.url.split(/[?#]/)[0], response.clone());
    return response;
  });
  network.catch(() => {}); // answered from the cache instead; not an error
  const wait = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS));
  try {
    const fast = await Promise.race([network, wait]);
    if (fast) return fast;
  } catch {
    /* offline: the copy below */
  }
  const cached = await cache.match(request, { ignoreSearch: true }) || await cache.match(new URL('./', request.url).href, { ignoreSearch: true });
  return cached || network;
}

async function file(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.status === 200 && response.type === 'basic') cache.put(request, response.clone());
  return response;
}

async function range(request) {
  const cached = await (await caches.open(CACHE)).match(request, { ignoreSearch: true });
  if (!cached) return fetch(request);
  const body = await cached.blob();
  const match = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  const size = body.size;
  let start = match && match[1] !== '' ? Number(match[1]) : 0;
  let end = match && match[2] !== '' ? Number(match[2]) : size - 1;
  if (match && match[1] === '' && match[2] !== '') { start = Math.max(0, size - Number(match[2])); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
