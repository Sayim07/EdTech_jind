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
    port: 5174,
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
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
