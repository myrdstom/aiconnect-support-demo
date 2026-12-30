import { expect, test } from 'vitest';
import { readConfig } from './config.ts';

const LIVE = { NODE_ENV: 'production', DATABASE_URL: 'postgres://db/app', WEB_ORIGIN: 'https://support.example' };

test('a live backend does not start without its database and the site it serves', () => {
  expect(() => readConfig({ ...LIVE, DATABASE_URL: undefined })).toThrow('DATABASE_URL');
  expect(() => readConfig({ ...LIVE, WEB_ORIGIN: undefined })).toThrow('WEB_ORIGIN');
  // A browser sends its address with no slash at the end, so this one would never match.
  expect(() => readConfig({ ...LIVE, WEB_ORIGIN: 'https://support.example/' })).toThrow('WEB_ORIGIN');
  expect(readConfig(LIVE)).toMatchObject({ webOrigin: 'https://support.example', port: 3001 });
});

test('a developer\'s computer needs no settings', () => {
  expect(readConfig({})).toMatchObject({
    port: 3001, webOrigin: 'http://localhost:5173', requestsPerMinute: 120, database: { url: undefined },
  });
});

test.each(['', 'many', '0', '-5', '1.5'])('a request limit of "%s" stops the start', (limit) => {
  expect(() => readConfig({ REQUESTS_PER_MINUTE: limit })).toThrow('REQUESTS_PER_MINUTE');
});

test('numbers are read from the settings', () => {
  expect(readConfig({ PORT: '8080', REQUESTS_PER_MINUTE: '60' })).toMatchObject({ port: 8080, requestsPerMinute: 60 });
});
