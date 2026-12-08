/* StockFlow service worker. Keeps the app shell so it opens with no signal.
   It never caches API calls: the app keeps its own copy of data in IndexedDB. */
const VERSION = "sf-v1";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add("/offline")).catch(() => undefined));
  // the page asks us to take over (so a new version never changes under someone mid-sale)
});

self.addEventListener("message", (e) => {
  if (e.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(?:woff2?|png|svg|ico)$/.test(url.pathname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API and other sites go straight to the network

  if (isStatic(url)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            // clone now: the body is gone once the page has read it
            const copy = res.ok ? res.clone() : null;
            if (copy) caches.open(STATIC).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Pages and Next's navigation data: network first, last good copy when offline
  const isPage = req.mode === "navigate" || req.headers.get("RSC") || url.searchParams.has("_rsc");
  if (isPage) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.ok && !res.redirected ? res.clone() : null;
          if (copy) caches.open(PAGES).then((c) => c.put(req, copy));
          return res;
        })
        .catch(async () => {
          const hit = await caches.match(req, { ignoreSearch: req.mode === "navigate" });
          if (hit) return hit;
          if (req.mode === "navigate") return (await caches.match("/offline")) || Response.error();
          return Response.error();
        }),
    );
  }
});
