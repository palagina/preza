import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isDev = mode === 'dev';

  return {
    plugins: isDev ? [react()] : [react(), crx({ manifest: manifest as any })],
    server: {
      port: 5173,
    },
    build: {
      rollupOptions: {
        input: {
          sidepanel: 'src/sidepanel/index.html',
        },
      },
    },
  };
});
