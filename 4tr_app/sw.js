// 4トラック MTR の Service Worker
// 電波のない場所でもホーム画面から開けるよう、アプリのファイルを保存しておく。
// 毎回まずネットから最新を取りに行き（取れたら保存し直す）、つながらないときだけ保存分を使う。
// そのため、ファイルを更新しても番号を上げなくても新しいほうが使われる。
"use strict";

const CACHE = "mtr4-app-v1";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
];
const TIMEOUT_MS = 4000; // 電波が弱くて返ってこないときは、4 秒で保存分に切り替える

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("mtr4-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // 自分のサイトの GET だけを扱う（ほかは何もしないでブラウザに任せる）
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await withTimeout(fetch(req), TIMEOUT_MS);
    if (res.ok && res.type === "basic") cache.put(req, res.clone());
    return res;
  } catch (_) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    // 画面を開くときは、保存してあるトップページを出す
    if (req.mode === "navigate") {
      const top = (await cache.match("./")) || (await cache.match("index.html"));
      if (top) return top;
    }
    return new Response("オフラインのため読み込めませんでした", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}
