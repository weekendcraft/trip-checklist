"use strict";

const prefix = `trip-checklist:${self.registration.scope}:`;
const version = `${prefix}v4`;
const shell = new URL("./index.html", self.registration.scope).href;
const assets = ["./index.html", "./styles.css?v=3", "./app.js?v=4", "./items.js?v=3", "./weather.js?v=3", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"]
  .map(path => new URL(path, self.registration.scope).href);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(assets.map(url => new Request(url, { cache: "reload", redirect: "error" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === "navigate") {
    const path = new URL(request.url).pathname;
    const root = new URL(self.registration.scope).pathname;
    if (path !== root && path !== new URL(shell).pathname) return;
    // Keep the hosted sign-in flow online; use the saved shell when the network fails.
    event.respondWith(fetch(request).catch(async () => (await caches.open(version)).match(shell)));
  } else if (assets.includes(request.url)) {
    event.respondWith((async () => (await (await caches.open(version)).match(request)) || fetch(request))());
  }
});
