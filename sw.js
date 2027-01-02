/**
 * 村上春樹 全著作年表 — 軽量 Service Worker（Network-First 戦略）
 *
 * - オンライン時は常に最新ファイルをサーバーから取得し、背景でキャッシュを更新
 * - オフライン時・通信不安定時のみキャッシュから返却
 * - 外部オリジン（Amazon / カーリル / 出版社リンク等）はキャッシュせず素通り
 * - 相対パス（./）基準で GitHub Pages サブディレクトリ配信・Cloudflare Pages ルート配信の両対応
 */
const CACHE_NAME = 'murakami-bookshelf-v6';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/base.css',
  './styles/controls.css',
  './styles/bookshelf.css',
  './styles/modal.css',
  './decor.css',
  './gimmicks.css',
  './dust.css',
  './easter-eggs.css',
  './accessibility.css',
  './notebook.css',
  './data/novels.js',
  './data/nonfiction.js',
  './data/translations.js',
  './decor.js',
  './script.js',
  './decor-pairings.js',
  './ambient.js',
  './gimmicks.js',
  './dust.js',
  './easter-eggs.js',
  './accessibility.js',
  './notebook.js',
  './icons/favicon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE_NAME;
            })
            .map(function (oldKey) {
              return caches.delete(oldKey);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (!request || request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_e) {
    return;
  }

  // 外部オリジン（Amazon / カーリル / 出版社リンク / フォント等）は素通りさせる
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-First：オンライン時は常に最新を取得してキャッシュ更新、オフライン時のみキャッシュ返却
  event.respondWith(
    fetch(request)
      .then(function (networkResponse) {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic'
        ) {
          const responseToCache = networkResponse.clone();
          caches
            .open(CACHE_NAME)
            .then(function (cache) {
              return cache.put(request, responseToCache);
            })
            .catch(function () {});
        }
        return networkResponse;
      })
      .catch(function () {
        return caches.match(request).then(function (cachedResponse) {
          if (cachedResponse) return cachedResponse;
          if (request.mode === 'navigate') {
            return caches.match('./index.html').then(function (indexRes) {
              return indexRes || caches.match('./');
            });
          }
          return undefined;
        });
      })
  );
});
