/* B.Chat service worker. Plain JS, no build step. Keep this file at the repo root,
   next to index.html, so its scope covers the whole app. */
const VERSION = "bchat-v8-1";
const SHELL = ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data === "bchat-skip-waiting") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const fresh = await fetch(request, {cache:"no-store"});
    if (fresh && fresh.ok) cache.put("./", fresh.clone());
    return fresh;
  } catch (err) {
    const hit = await cache.match("./");
    if (hit) return hit;
    return new Response("B.Chat is offline and has not been saved on this device yet.", {
      status: 503,
      headers: {"Content-Type":"text/plain; charset=utf-8"}
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) return hit;
  const fresh = await fetch(request);
  if (fresh && fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (err) {
    data = {body: event.data ? event.data.text() : ""};
  }
  const title = data.title || "B.Chat";
  const options = {
    body: data.body || "",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    lang: "ar",
    dir: "rtl",
    tag: data.tag || "bchat",
    renotify: !!data.tag,
    data: {url: data.url || "./"}
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    for (const client of windows) {
      if (client.url.indexOf(self.registration.scope) === 0) {
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
