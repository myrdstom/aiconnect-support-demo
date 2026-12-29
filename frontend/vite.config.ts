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

export default defineConfig(({ mode }) => {
  const settings = loadEnv(mode, import.meta.dirname, 'VITE_');
  const headers = securityHeaders(backendOrigin({ NETLIFY: process.env.NETLIFY, ...settings }));
  return {
    plugins: [react(), writeHeaders(headers)],
    server: { port: 5173, strictPort: true },
    // The built site on this computer gets the headers its host will send.
    preview: { strictPort: true, headers },
    test: { environment: 'jsdom' },
  };
});
