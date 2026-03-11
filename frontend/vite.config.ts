import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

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
          output: {
            manualChunks: {
              pptxgenjs: ['pptxgenjs'],
              mammoth: ['mammoth'],
            },
          },
        },
      },
    };
  }

  // For Chrome extension or dev mode
  const plugins: any[] = [react()];
  
  plugins.push({
    name: 'copy-extension-files',
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist');
      
      // Copy _locales folder
      const localesSrc = path.resolve(__dirname, '_locales');
      const localesDest = path.resolve(dist, '_locales');
      if (fs.existsSync(localesSrc)) {
        const copyRecursive = (source: string, target: string) => {
          if (!fs.existsSync(target)) {
            fs.mkdirSync(target, { recursive: true });
          }
          const files = fs.readdirSync(source);
          files.forEach(file => {
            const srcPath = path.join(source, file);
            const destPath = path.join(target, file);
            if (fs.statSync(srcPath).isDirectory()) {
              copyRecursive(srcPath, destPath);
            } else {
              fs.copyFileSync(srcPath, destPath);
            }
          });
        };
        copyRecursive(localesSrc, localesDest);
        console.log('✓ Copied _locales to dist');
      }
      
      // Copy manifest.json
      const manifestSrc = path.resolve(__dirname, 'public/manifest.json');
      const manifestDest = path.resolve(dist, 'manifest.json');
      if (fs.existsSync(manifestSrc)) {
        fs.copyFileSync(manifestSrc, manifestDest);
        console.log('✓ Copied manifest.json to dist');
      }
    },
  });
  
  return {
    plugins,
    server: {
      port: 5173,
    },
    build: {
      rollupOptions: {
        input: {
          index: 'src/sidepanel/index.html',
          'service-worker': 'src/background/service-worker.ts',
        },
        output: {
          entryFileNames: (chunkInfo) => {
            return chunkInfo.name === 'service-worker' 
              ? '[name].js'
              : 'assets/[name]-[hash].js';
          },
          manualChunks: {
            pptxgenjs: ['pptxgenjs'],
            mammoth: ['mammoth'],
          },
        },
      },
    },
  };
});
