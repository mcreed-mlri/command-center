/* Training Unit — Command Center
   Caches the app shell so the launcher opens instantly and works offline.
   Bump CACHE when you change the files below. That bump is also what tells an
   installed PWA to reload itself: the pages watch for a new worker taking over
   and refresh on the spot, so an unbumped edit reaches browsers but not
   home-screen apps. */
const CACHE = "tu-shell-v79";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "favicon.ico", "icons/app/icon.svg",
  // The focus pages carry their own baked-in task snapshot, so they are the
  // pages most able to work offline. They have to be cached to get the chance.
  "marlie/", "olivia/", "carolina/", "ashley/",
  "icons/app/icon-16.png", "icons/app/icon-24.png", "icons/app/icon-32.png", "icons/app/icon-44.png", "icons/app/icon-48.png",
  "icons/app/icon-64.png", "icons/app/icon-96.png", "icons/app/icon-128.png", "icons/app/icon-180.png", "icons/app/icon-192.png",
  "icons/app/icon-256.png", "icons/app/icon-512.png", "icons/app/icon-maskable-512.png",
  "icons/slack.svg", "icons/monday.svg", "icons/otter.svg", "icons/google-drive.svg",
  "icons/gmail-icon.png", "icons/google-calendar-icon.png",
  "icons/claude.svg", "icons/zotero.png", "icons/brightspace.png", "icons/brightspacemanager.svg",
  "icons/learning-hub.svg", "icons/hub-wiki.svg", "icons/draft-center.svg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  // Network-first for navigations (so edits show up), cache fallback offline.
  // The fallback has to be the page that was actually asked for: serving
  // index.html for /marlie/ would render the launcher under the wrong path,
  // where its relative icons/… URLs resolve to /marlie/icons/… and break.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // Refresh the offline copy of whichever page you actually visited,
          // so an offline focus page shows a recent snapshot, not install-day.
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(async () => {
          const c = await caches.open(CACHE);
          return (
            (await c.match(req, { ignoreSearch: true })) ||
            (await c.match("index.html"))
          );
        })
    );
    return;
  }
  // Cache-first for the shell assets.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
