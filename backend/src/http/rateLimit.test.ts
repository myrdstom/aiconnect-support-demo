import express from 'express';
import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { rateLimit } from './rateLimit.ts';

afterEach(() => vi.useRealTimers());

test('one visitor is counted apart from others, and may go on in the next minute', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 0 });
  const app = express().use(rateLimit(1), (_request, response) => {
    response.sendStatus(204);
  });
  const visit = (address: string) => request(app).get('/').set('X-Real-IP', address);
  expect((await visit('1.1.1.1')).status).toBe(204);
  vi.setSystemTime(20_000);
  const refused = await visit('1.1.1.1');
  expect(refused.status).toBe(429);
  expect(refused.headers['retry-after']).toBe('40');
  expect((await visit('2.2.2.2')).status).toBe(204);
  vi.setSystemTime(60_000);
  expect((await visit('1.1.1.1')).status).toBe(204);
});
