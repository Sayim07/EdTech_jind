/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import { redact } from '@tanstack/redact/vite'

const ReactCompilerConfig = {
  target: '19',
};

// https://vite.dev/config/
export default defineConfig({
  envDir: path.resolve(import.meta.dirname, '../../'),
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler', ReactCompilerConfig]],
      },
    } as any),
    tailwindcss(),
    // @tanstack/redact swaps React for its own runtime, which breaks Testing Library under Vitest
    ...(process.env.VITEST ? [] : [redact()]),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    css: true,
    coverage: {
      reporter: ['text', 'html'],
    },
  },
  server: {
    port: 5173,
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          if (id.includes('node_modules/pdfjs-dist')) {
            return 'pdf-vendor';
          }

          if (id.includes('node_modules/katex')) {
            return 'katex-vendor';
          }

          if (
            id.includes('node_modules/react-dnd') ||
            id.includes('node_modules/dnd-core') ||
            id.includes('node_modules/@react-dnd')
          ) {
            return 'dnd-vendor';
          }

          if (id.includes('node_modules/react-select')) {
            return 'select-vendor';
          }

          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/')
          ) {
            return 'react-vendor';
          }

          if (id.includes('node_modules/react-router')) {
            return 'router-vendor';
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      'cim-cloud': path.resolve(import.meta.dirname, '../cim-cloud/src/index.ts'),
      'cim-atoms/connected': path.resolve(import.meta.dirname, '../cim-atoms/src/connected'),
      'cim-atoms': path.resolve(import.meta.dirname, '../cim-atoms/src/index.ts'),
    },
  },
  optimizeDeps: {
    include: ['katex'],
  },
});
