// What the built site needs from its host: the backend's address, and headers that limit what a page can load or reach.
// Vite runs this as it builds; nothing here goes to the browser.

import { LOCAL_CONNECT_SOURCES } from '@tensorpass/aiconnect/local-connection';

type Environment = Record<string, string | undefined>;

/** The backend's address. On Netlify a missing or wrong one stops the build, before a broken site goes live. */
export function backendOrigin({ NETLIFY, VITE_BACKEND_URL }: Environment): string {
  const address = VITE_BACKEND_URL || 'http://localhost:3001';
  if (NETLIFY && !/^https:\/\/[^/]+$/.test(address)) {
    throw new Error('Set VITE_BACKEND_URL to the backend\'s address, such as https://api.example, with no path.');
  }
  return address;
}

export function securityHeaders(backend: string): Record<string, string> {
  // The backend, the AI accounts a visitor signs in to on the page, and the TensorPass app on the same phone.
  const reachable = [
    '\'self\'', backend, 'https://openrouter.ai', 'https://plan.tensorpass.app', ...LOCAL_CONNECT_SOURCES,
  ];
  const policy = [
    'default-src \'self\'',
    'script-src \'self\'',
    // AI Connect draws the AI providers' marks from data addresses, and shows a picked file from a blob address.
    'img-src \'self\' data: blob:',
    `connect-src ${reachable.join(' ')}`,
    'object-src \'none\'',
    'base-uri \'none\'',
    'form-action \'self\'',
    'frame-ancestors \'none\'',
  ];
  return {
    'Content-Security-Policy': policy.join('; '),
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

// How long browsers keep files without asking again. A built file's name changes with its content, so it can stay for a
// year. A photo's name does not, so a changed photo takes up to a week to reach a visitor who has the old one.
const KEPT = {
  '/photos/*': { 'Cache-Control': 'public, max-age=604800' },
  '/assets/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
};

/** The headers of every page, and of the files browsers keep, in the format of Netlify's `_headers` file. */
export function headersFile(headers: Record<string, string>): string {
  return Object.entries({ '/*': headers, ...KEPT })
    .map(([path, own]) => [path, ...Object.entries(own).map(([name, value]) => `  ${name}: ${value}`), ''].join('\n'))
    .join('\n');
}
