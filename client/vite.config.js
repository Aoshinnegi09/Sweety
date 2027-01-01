import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    root,
    plugins: [react()],
    server: { port: 5173, proxy: { '/api': 'http://localhost:' + (env.PORT || '4000') } },
    build: {
      outDir: 'dist',
      rollupOptions: {
        output: { manualChunks: { charts: ['recharts'] } }
      }
    },
    test: { environment: 'jsdom', setupFiles: ['./test/setup.js'], include: ['test/*.test.jsx'] }
  };
});
