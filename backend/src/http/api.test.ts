import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { DatabaseConnection } from '../db/database.ts';
import { cases } from '../db/schema.ts';
import { seedDatabase } from '../db/seed/seed.ts';
import { openTestDatabase } from '../db/testDatabase.ts';
import { loadGuides } from '../guides/guides.ts';
import { createSupportDesk } from '../support/supportDesk.ts';
import type { SupportDesk } from '../support/supportDesk.ts';
import { createApp } from './app.ts';

const TODAY = '2026-12-28';
const WEB = 'https://support.example';
const SESSION = '11111111-1111-4111-8111-111111111111';
const OTHER_SESSION = '22222222-2222-4222-8222-222222222222';
let connection: DatabaseConnection;
let desk: SupportDesk;

beforeAll(async () => {
  connection = await openTestDatabase();
  await seedDatabase(connection.db, TODAY);
  desk = createSupportDesk(connection.db, () => TODAY);
});
beforeEach(async () => {
  await connection.db.delete(cases);
});
afterAll(() => connection.close());

const app = (requestsPerMinute = 1000) => createApp({
  db: connection.db, desk, guides: loadGuides(), webOrigin: WEB, requestsPerMinute,
});
const get = (path: string, session = SESSION) => request(app()).get(path).set('X-Demo-Session', session);

test('the health check answers once the database does', async () => {
  const response = await request(app()).get('/health');
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
  expect(response.headers).not.toHaveProperty('x-powered-by');
});

test('the health check fails when the database does not answer', async () => {
  const broken = createApp({
    db: { execute: () => Promise.reject(new Error('down')) } as never, desk, guides: [],
    webOrigin: WEB, requestsPerMinute: 10,
  });
  expect((await request(broken).get('/health')).status).toBe(503);
});

test('all 30 products are listed', async () => {
  const { body } = await get('/api/products');
  expect(body.products).toHaveLength(30);
  expect(body.products[0]).toMatchObject({ id: 'kestrel-one', name: 'Kestrel One', priceCents: 19900 });
});

test('a product comes with the guides that help with it', async () => {
  const { body } = await get('/api/products/kestrel-home');
  expect(body.product.name).toBe('Kestrel Home');
  expect(body.guides).toContainEqual({
    slug: 'wifi-setup', title: 'Connect Kestrel Home to Wi-Fi', summary: 'Set the speaker up on your home network.',
  });
  expect(body.guides).not.toContainEqual(expect.objectContaining({ slug: 'noise-cancelling' }));
});

test('guides are listed without their text, and one guide has all of it', async () => {
  const { body: list } = await get('/api/guides');
  expect(list.guides).toHaveLength(13);
  expect(list.guides[0]).not.toHaveProperty('sections');
  const { body } = await get('/api/guides/charging');
  expect(body.guide.sections[0].anchor).toBe('it-will-not-charge-or-turn-on');
});

test('the six sample customers come with their story and order', async () => {
  const { body } = await get('/api/sample-customers');
  expect(body.customers).toHaveLength(6);
  expect(body.customers[0]).toMatchObject({
    name: 'Maya Chen', email: 'maya.chen@example.com',
    order: { number: 'KA-1001', items: [{ productId: 'kestrel-one', inWarranty: true }] },
  });
});

test('orders come a page at a time', async () => {
  const { body } = await get('/api/orders?page=2');
  expect(body).toMatchObject({ page: 2, pages: 9, total: 206 });
  expect(body.orders).toHaveLength(25);
  expect(body.orders[0]).toEqual({
    number: 'KA-2020', customerName: expect.any(String), purchasedOn: expect.any(String),
    products: expect.any(Array),
  });
});

test.each(['0', 'two', '1.5', '-1', '1e9'])('a page number of %s is refused', async (page) => {
  const response = await get(`/api/orders?page=${page}`);
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('bad_request');
});

test('a visitor sees their own cases and nobody else\'s', async () => {
  await desk.createTicket({
    orderNumber: 'KA-1001', email: 'maya.chen@example.com', summary: 'Private', sessionId: SESSION, idempotencyKey: 'a',
  });
  expect((await get('/api/cases')).body.cases).toMatchObject([{ summary: 'Private' }]);
  expect((await get('/api/cases', OTHER_SESSION)).body.cases).toEqual([]);
});

test.each(['', 'not-a-session'])('a request with the session "%s" is refused', async (session) => {
  const response = await get('/api/cases', session);
  expect(response.status).toBe(400);
  expect(response.body.error).toEqual({ code: 'bad_request', message: 'The X-Demo-Session header must be a UUID.' });
});

test.each(['/api/products/none', '/api/guides/none', '/nowhere'])('%s gets a JSON 404', async (path) => {
  const response = await get(path);
  expect(response.status).toBe(404);
  expect(response.body.error.code).toBe('not_found');
});

test('only the site may read answers in a browser', async () => {
  const allowed = await get('/api/products').set('Origin', WEB);
  expect(allowed.headers['access-control-allow-origin']).toBe(WEB);
  const refused = await get('/api/products').set('Origin', 'https://evil.example');
  expect(refused.status).toBe(403);
  expect(refused.headers).not.toHaveProperty('access-control-allow-origin');
});

test('a browser may ask to send the session header', async () => {
  const response = await request(app()).options('/api/cases').set('Origin', WEB)
    .set('Access-Control-Request-Method', 'GET').set('Access-Control-Request-Headers', 'x-demo-session');
  expect(response.status).toBe(204);
  expect(response.headers['access-control-allow-headers']?.toLowerCase()).toContain('x-demo-session');
});

test('too many requests from one address are refused until the minute ends', async () => {
  const limited = app(2);
  const from = (address: string) => request(limited).get('/api/guides').set('X-Real-IP', address);
  expect((await from('203.0.113.1')).status).toBe(200);
  expect((await from('203.0.113.1')).status).toBe(200);
  const refused = await from('203.0.113.1');
  expect(refused.status).toBe(429);
  expect(refused.body.error.code).toBe('too_many_requests');
  expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
  expect((await from('203.0.113.2')).status).toBe(200);
  expect((await request(limited).get('/health')).status).toBe(200);
});

test('a fault is reported without its details', async () => {
  const faulty = createApp({
    db: connection.db, desk: { ...desk, listCases: () => Promise.reject(new Error('secret detail')) },
    guides: [], webOrigin: WEB, requestsPerMinute: 10, logError: () => {},
  });
  const response = await request(faulty).get('/api/cases').set('X-Demo-Session', SESSION);
  expect(response.status).toBe(500);
  expect(JSON.stringify(response.body)).not.toContain('secret');
});
