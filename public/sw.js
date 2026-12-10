// Service worker: network-first for same-origin GETs (so content stays fresh online),
// falling back to the cache when offline. Cross-origin requests (live weather and place
// search from Open-Meteo) always go to the network and are never cached.
//
// On install it also stores the app's core pages and the scripts and styles they load,
// so the app opens with no connection at all — Today can then show today's saved plan,
// or the offline screen with the warning signs (app/today/offline.tsx). Only the app
// itself is cached here; the saved plan lives in localStorage like everything else.
const CACHE = "climatize-v2";
const CORE = ["/", "/today", "/log", "/check", "/onboarding", "/change-cities", "/privacy", "/how-it-works"];

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  await Promise.allSettled(
    CORE.map(async (path) => {
      const res = await fetch(path, { cache: "reload" });
      if (!res.ok) return;
      const html = await res.clone().text();
      await cache.put(path, res);
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
    }),
  );
  await Promise.allSettled([...assets].map((a) => cache.add(a)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().finally(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const OFFLINE_PAGE = new Response(
  "<!doctype html><meta name=viewport content='width=device-width'><title>Offline</title>" +
    "<p style='font:16px system-ui;padding:24px'>You're offline and this page isn't saved on this device. " +
    "<a href='/today'>Open today's plan</a></p>",
  { headers: { "Content-Type": "text/html; charset=utf-8" } },
);

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // weather/geocoding → network only
  if (url.pathname.includes("hot-update") || url.pathname.startsWith("/_next/webpack")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        // Pages are matched without their query (/log?day=yesterday → /log) and without
        // a trailing slash. A page that was never saved gets a plain offline note — never
        // a different page, which could bounce between redirects.
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const bare = url.pathname.replace(/\/+$/, "") || "/";
          return (await caches.match(bare)) || OFFLINE_PAGE.clone();
        }
        return Response.error();
      }),
  );
});
