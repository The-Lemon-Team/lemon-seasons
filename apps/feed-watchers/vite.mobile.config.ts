import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function renameMobileHtmlToIndex(): Plugin {
  return {
    name: 'rename-mobile-html-to-index',
    enforce: 'post',
    generateBundle(_options, bundle) {
      if (bundle['mobile.html']) {
        bundle['mobile.html'].fileName = 'index.html';
        bundle['index.html'] = bundle['mobile.html'];
        delete bundle['mobile.html'];
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), renameMobileHtmlToIndex()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@lenta/seasons-neurons': path.resolve(__dirname, '../../packages/seasons-neurons/dist'),
    },
    dedupe: ['react', 'react-dom', 'lucide-react'],
  },
  server: {
    port: 5183,
    host: true,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist-mobile',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'mobile.html'),
    },
  },
});
