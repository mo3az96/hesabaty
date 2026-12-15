import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// الموقع بيتنشر على https://mo3az96.github.io/hesabaty/
export default defineConfig({
  base: '/hesabaty/',
  plugins: [react()],
  server: { port: 5173 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
});
