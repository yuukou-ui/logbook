/* 5分ログブック：電波がなくても開けるようにする。
   まずネットワークを試し、だめなときだけ保存しておいた版を返す。
   利用者の記録（localStorage）には触らない。 */
"use strict";

const PREFIX = "logbook-";
const CACHE = PREFIX + "v1";
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

// 古い版を消す。同じドメインの別アプリのキャッシュは消さないよう、名前の頭で見分ける
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // 同じサイトの GET だけ扱う（Google Fonts などはブラウザに任せる）
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(event));
});

async function networkFirst(event) {
  const request = event.request;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  } catch (error) {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request, { ignoreSearch: true })
      || (request.mode === "navigate" && await cache.match("index.html"));
    if (saved) return saved;
    throw error;
  }
}
