/**
 * The game's service worker (ADR-0153): the files whose names carry a hash of their content never
 * change, so they are kept and served from here; the page and the asset list are asked from the
 * network first, so a new version shows at the next start, and from here without a network.
 * It never touches the saves (IndexedDB).
 */
const CACHE = 'hangyavilag-files';
/** Vite's `name-Hash1234.js`, and the assets' `name.0123456789.webp`. */
const HASHED = /\/assets\/(?:.*\/)?[^/]+(?:-[\w-]{8}|\.[0-9a-f]{10})\.\w+$/;
const PAGE = new URL('./', self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(PAGE)) return;
  if (HASHED.test(new URL(request.url).pathname)) event.respondWith(kept(request));
  else if (request.mode === 'navigate') event.respondWith(fresh(PAGE));
  else if (request.url === `${PAGE}assets/manifest.json`) event.respondWith(fresh(request.url));
});

/** From the page, once the game runs: the files this version has used so far. */
self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {};
  if (type === 'started' && Array.isArray(urls)) event.waitUntil(settle(urls));
});

async function kept(request) {
  const cache = await caches.open(CACHE);
  const known = await cache.match(request.url);
  if (known) return known;
  const response = await fetch(request);
  if (response.ok) await store(cache, request.url, response);
  return response;
}

/** The newest from the network; what was kept last when there is none. */
async function fresh(url) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (response.ok) await store(cache, url, response);
    return response;
  } catch (error) {
    const known = await cache.match(url);
    if (known) return known;
    throw error;
  }
}

/** A full disk must not stop the game: it goes on without keeping the file. */
async function store(cache, url, response) {
  try {
    await cache.put(url, response.clone());
  } catch {
    // Not kept; it comes from the network next time.
  }
}

/**
 * Keeps what the first visit loaded before this worker ran (from the browser's own cache, so
 * nothing downloads twice), and lets the files of older versions go.
 */
async function settle(urls) {
  const cache = await caches.open(CACHE);
  const used = new Set(
    urls.filter((url) => url.startsWith(PAGE) && HASHED.test(new URL(url).pathname)),
  );
  for (const url of [PAGE, `${PAGE}assets/manifest.json`]) {
    if (!(await cache.match(url))) await fresh(url).catch(() => undefined);
  }
  for (const url of used) {
    if (await cache.match(url)) continue;
    const response = await fetch(url).catch(() => null);
    if (response?.ok) await store(cache, url, response);
  }
  const named = await namesOf(cache);
  for (const { url } of await cache.keys()) {
    if (!HASHED.test(new URL(url).pathname) || used.has(url)) continue;
    if (!named.has(url.slice(url.lastIndexOf('/') + 1))) await cache.delete(url);
  }
}

/** The hashed names the current page, its scripts and the asset list speak of. */
async function namesOf(cache) {
  const names = new Set();
  const read = async (url) => {
    const text = await (await cache.match(url))?.text();
    for (const [name] of (text ?? '').matchAll(/[\w.-]+(?:-[\w-]{8}|\.[0-9a-f]{10})\.\w+/g)) {
      if (names.has(name)) continue;
      names.add(name);
      if (name.endsWith('.js')) await read(`${PAGE}assets/${name}`);
    }
  };
  await read(PAGE);
  await read(`${PAGE}assets/manifest.json`);
  return names;
}
