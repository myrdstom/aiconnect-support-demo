import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { backendOrigin, headersFile, securityHeaders } from './hosting.ts';

const writeHeaders = (headers: Record<string, string>): Plugin => ({
  name: 'netlify-headers',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile(headers) });
  },
});

// The browser connects to the backend while it still loads the page's code, so the first answer comes sooner.
const connectEarly = (backend: string): Plugin => ({
  name: 'connect-early',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'preconnect', href: backend, crossorigin: '' }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig(({ mode }) => {
  const settings = loadEnv(mode, import.meta.dirname, 'VITE_');
  const backend = backendOrigin({ NETLIFY: process.env.NETLIFY, ...settings });
  const headers = securityHeaders(backend);
  return {
    plugins: [react(), writeHeaders(headers), connectEarly(backend)],
    server: { port: 5173, strictPort: true },
    // The built site on this computer gets the headers its host will send.
    preview: { strictPort: true, headers },
    test: {
      environment: 'jsdom',
      coverage: {
        include: ['src/**/*.{ts,tsx}', 'hosting.ts'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/services/testBackend.ts'],
        reporter: ['text-summary'],
        thresholds: { statements: 95, branches: 82, functions: 92, lines: 95 },
      },
    },
  };
});
