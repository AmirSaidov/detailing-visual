import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // three.js грузится отдельным ленивым чанком (~165 КБ gzip), это ожидаемо
  build: { target: 'es2020', cssMinify: true, chunkSizeWarningLimit: 700 },
});
