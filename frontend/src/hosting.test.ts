// @vitest-environment node
import { expect, test } from 'vitest';
import { backendOrigin, headersFile, securityHeaders } from '../hosting.ts';

test('Netlify\'s build stops without a backend address it can use', () => {
  expect(() => backendOrigin({ NETLIFY: 'true' })).toThrow('VITE_BACKEND_URL');
  for (const address of ['https://api.example/', 'https://api.example/v1', 'http://api.example', 'api.example']) {
    expect(() => backendOrigin({ NETLIFY: 'true', VITE_BACKEND_URL: address }), address).toThrow('VITE_BACKEND_URL');
  }
  expect(backendOrigin({ NETLIFY: 'true', VITE_BACKEND_URL: 'https://api.example' })).toBe('https://api.example');
});

test('on a developer\'s computer the local backend is the default', () => {
  expect(backendOrigin({})).toBe('http://localhost:3001');
});

test('the headers file protects every page, one header a line', () => {
  const [everyPage] = headersFile(securityHeaders('https://api.example')).split('\n\n');
  const [path, ...lines] = everyPage!.split('\n');
  expect(path).toBe('/*');
  expect(lines.every((line) => /^ {2}[A-Z][A-Za-z-]+: \S/.test(line))).toBe(true);
  expect(lines.join('\n')).toContain('https://api.example');
});

test('browsers keep photos and built files, and ask again for pages', () => {
  const sections = headersFile(securityHeaders('https://api.example')).trimEnd().split('\n\n');
  const kept = sections.filter((section) => section.includes('Cache-Control')).map((section) => section.split('\n')[0]);
  // No page has an address under these, or a visitor could be left with an old one.
  expect(kept).toEqual(['/photos/*', '/assets/*']);
});
