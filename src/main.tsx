/// <reference types="vite/client" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// アプリケーションのルート要素に React ツリーをマウントする
const rootElement = document.getElementById('root');

if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// 本番ビルド環境のみ Service Worker を登録し、開発時のキャッシュ干渉を防ぐ
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service Worker 登録失敗時はアプリ本体の動作を止めずに無視する
    });
  });
}
