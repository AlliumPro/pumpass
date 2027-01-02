import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Новую версию включает сам человек: страница не перезагрузится посреди ввода.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        id: '/',
        name: 'PumpAss',
        short_name: 'PumpAss',
        description: 'Workout log',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#111016',
        background_color: '#111016',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Кириллица и латиница нужны офлайн, остальные наборы шрифтов грузятся по требованию.
        globPatterns: ['**/*.{js,css,html}', '**/*-{latin,cyrillic}-wght-*.woff2'],
        // Запросы к API, включая возврат из Telegram, должны доходить до сервера.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
