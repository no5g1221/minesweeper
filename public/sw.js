/**
 * MineLogic PWA 用 Service Worker
 * 同一オリジンの GET リクエストに対して Network-First 戦略でキャッシュ制御を行う。
 */

const CACHE_NAME = 'minelogic-cache-v3';

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon.svg',
];

/**
 * インストール時にアプリシェルを事前キャッシュし、待機せず即座に有効化する
 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

/**
 * アクティベート時に古いバージョンのキャッシュを全削除し、制御下のクライアントへ即時適用する
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/**
 * Network-First 戦略でリクエストを処理する
 * - 同一オリジンの GET リクエストのみを対象とする
 * - オンライン時は最新を取得してキャッシュへ保存し、オフライン時はキャッシュから返却する
 * - HTML ナビゲーションが失敗した場合は '/index.html' へフォールバックする
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.ok &&
          networkResponse.type === 'basic'
        ) {
          const responseClone = networkResponse.clone();
          void caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, responseClone))
            .catch(() => {
              // キャッシュ書き込み失敗時はレスポンス返却を優先して握りつぶす
            });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) {
          return cached;
        }

        if (request.mode === 'navigate') {
          const fallback = await caches.match('/index.html');
          if (fallback) {
            return fallback;
          }
        }

        return new Response('オフラインのためリソースを取得できません。', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }),
  );
});
