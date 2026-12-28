import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from './app.ts';

test('the health check reports that the server is up', async () => {
  const response = await request(createApp()).get('/health');
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
});

test('an unknown address gets a JSON 404', async () => {
  const response = await request(createApp()).get('/nowhere');
  expect(response.status).toBe(404);
  expect(response.body).toEqual({ error: { code: 'not_found', message: 'Nothing exists at this address.' } });
});

test('responses do not reveal the server framework', async () => {
  const response = await request(createApp()).get('/health');
  expect(response.headers).not.toHaveProperty('x-powered-by');
});
