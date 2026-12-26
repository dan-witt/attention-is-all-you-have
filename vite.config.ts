import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5202, strictPort: true, watch: { ignored: ['**/reports/**', '**/dist/**'] } },
  build: { target: 'es2023' },
});
