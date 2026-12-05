import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Vite ビルドおよび開発サーバー設定
 * スマホ実機から同一 Wi-Fi 経由で動作確認できるよう server.host を true に設定している
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
  },
});
