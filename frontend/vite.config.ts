import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isDev = mode === 'dev';
  const isExtension = process.env.BUILD_TARGET === 'extension';

  // For static site deployment (Render, Vercel, etc.)
  if (!isExtension && !isDev) {
    return {
      plugins: [react()],
      server: {
        port: 5173,
      },
      build: {
        outDir: 'dist',
        rollupOptions: {
          input: 'index.html', // Use root index.html
        },
      },
    };
  }

  // For Chrome extension or dev mode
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
