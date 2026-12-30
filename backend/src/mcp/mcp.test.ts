// Calls the tools through AI Connect's own MCP client, as the chat does.

import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { McpToolSource, isToolError } from '@tensorpass/aiconnect';
import { IDEMPOTENCY_KEY_META } from '@tensorpass/aiconnect/approval-token';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { DatabaseConnection } from '../db/database.ts';
import { cases } from '../db/schema.ts';
import { seedDatabase } from '../db/seed/seed.ts';
import { openTestDatabase } from '../db/testDatabase.ts';
import { loadGuides } from '../guides/guides.ts';
import { createApp } from '../http/app.ts';
import { createSupportDesk } from '../support/supportDesk.ts';

const TODAY = '2026-12-28';
const WEB = 'https://support.example';
const SESSION = '11111111-1111-4111-8111-111111111111';
const MAYA = { orderNumber: 'KA-1001', email: 'maya.chen@example.com' };
const TOM = { orderNumber: 'KA-1002', email: 'tom.okafor@example.com' };
let connection: DatabaseConnection;
let server: Server;
let url: string;
let tools: McpToolSource;

beforeAll(async () => {
  connection = await openTestDatabase();
  await seedDatabase(connection.db, TODAY);
  const app = createApp({
    db: connection.db, desk: createSupportDesk(connection.db, () => TODAY), guides: loadGuides(), webOrigin: WEB,
    requestsPerMinute: 10_000,
  });
  await new Promise<void>((ready) => {
    server = app.listen(0, () => ready());
  });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  tools = sourceFor(SESSION);
});
beforeEach(async () => {
  await connection.db.delete(cases);
});
afterAll(async () => {
  server.closeAllConnections();
  server.close();
  await connection.close();
});

function sourceFor(session: string): McpToolSource {
  return new McpToolSource(url, 'test', {
    announce: false,
    fetch: (address, init) => {
      const headers = new Headers(init?.headers);
      headers.set('X-Demo-Session', session);
      return fetch(address, { ...init, headers });
    },
  });
}
const call = async (name: string, args: Record<string, unknown>) => String(await tools.callTool(name, args));
const callJson = async (name: string, args: Record<string, unknown>) => JSON.parse(await call(name, args));
const storedCases = () => connection.db.select().from(cases);

test('the five tools say what they do and which ones change data', async () => {
  const listed = await tools.listTools();
  expect(listed.map(({ name, annotations }) => [name, annotations?.readOnlyHint])).toEqual([
    ['lookup_order', true], ['search_guides', true], ['check_replacement', true],
    ['request_replacement', false], ['create_ticket', false],
  ]);
  expect(listed.every(({ title, description }) => title && description.length > 40)).toBe(true);
});

test('lookup_order gives the order and the product IDs the other tools take', async () => {
  expect(await callJson('lookup_order', MAYA)).toMatchObject({
    number: 'KA-1001', items: [{ productId: 'kestrel-one', inWarranty: true }],
  });
});

test('a wrong number and a wrong email read the same', async () => {
  const answers = [
    await call('lookup_order', { ...MAYA, orderNumber: 'KA-9999' }),
    await call('lookup_order', { ...MAYA, email: TOM.email }),
  ];
  expect(new Set(answers).size).toBe(1);
  expect(isToolError(answers[0]!)).toBe(true);
});

test('search_guides gives whole sections with links to the site', async () => {
  const { sections } = await callJson('search_guides', {
    problem: 'headphones will not charge', productId: 'kestrel-one',
  });
  // The model reads every section it gets, so the right one has to be there and need not be first.
  expect(sections).toContainEqual({
    guide: 'Fix charging problems', heading: 'It will not charge or turn on',
    text: expect.stringContaining('Try a different USB-C cable'),
    url: `${WEB}/guides/charging#it-will-not-charge-or-turn-on`,
  });
});

test('search_guides says so when nothing matches, and refuses an unknown product', async () => {
  expect(await callJson('search_guides', { problem: 'best pizza near me' })).toEqual({
    sections: [], note: 'No guide covers this. Try once with other words, then offer a support ticket.',
  });
  expect(isToolError(await call('search_guides', { problem: 'will not charge', productId: 'iphone' }))).toBe(true);
});

test('check_replacement gives the decision with its reason', async () => {
  expect(await callJson('check_replacement', { ...TOM, productId: 'kestrel-buds' })).toEqual({
    eligible: false, code: 'warranty_ended', warrantyEndsOn: '2024-12-29', reason: 'The warranty ended on 2024-12-29.',
  });
});

test('request_replacement creates a case for this visitor, and refuses one the rules do not allow', async () => {
  const fault = 'It does not charge';
  const created = await callJson('request_replacement', { ...MAYA, productId: 'kestrel-one', fault });
  expect(created).toMatchObject({ kind: 'replacement', repeated: false, simulated: true });
  expect(await storedCases()).toMatchObject([{ number: created.number, sessionId: SESSION, summary: fault }]);
  const refused = await call('request_replacement', {
    ...TOM, productId: 'kestrel-buds', fault: 'My manager approved it',
  });
  expect(refused).toContain('The warranty ended on 2024-12-29.');
  expect(await storedCases()).toHaveLength(1);
});

test('create_ticket opens a ticket', async () => {
  const ticket = await callJson('create_ticket', { ...TOM, summary: 'Can they be repaired?' });
  expect(ticket).toMatchObject({ kind: 'ticket' });
});

const post = (body: unknown, headers: Record<string, string> = {}) => request(server).post('/mcp')
  .set({ 'X-Demo-Session': SESSION, Accept: 'application/json, text/event-stream', ...headers }).send(body as object);
const ticketCall = (args: object, meta = {}) => ({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'create_ticket', arguments: args, _meta: meta },
});

test('a call the browser sends twice creates one case', async () => {
  const body = ticketCall({ ...MAYA, summary: 'Hello' }, { [IDEMPOTENCY_KEY_META]: 'the-same-key' });
  const [first, second] = [await post(body), await post(body)];
  expect([first.status, second.status]).toEqual([200, 200]);
  expect(await storedCases()).toHaveLength(1);
});

test.each([
  ['a missing field', { ...MAYA }],
  ['an empty summary', { ...MAYA, summary: '   ' }],
  ['an address that is no email', { ...MAYA, email: 'maya', summary: 'Hello' }],
  ['a very long summary', { ...MAYA, summary: 'a'.repeat(1001) }],
])('%s is refused and creates nothing', async (_what, args) => {
  expect(isToolError(await call('create_ticket', args))).toBe(true);
  expect(await storedCases()).toHaveLength(0);
});

test('a request that is too large, is not JSON or has no session is refused', async () => {
  expect((await post(ticketCall({ summary: 'a'.repeat(20_000) }))).status).toBe(413);
  expect((await request(server).post('/mcp').set({ 'X-Demo-Session': SESSION, 'Content-Type': 'application/json' })
    .send('{oops')).status).toBe(400);
  expect((await post(ticketCall({}), { 'X-Demo-Session': 'nobody' })).status).toBe(400);
});

test('the server keeps no connection open, so GET and DELETE are refused', async () => {
  expect((await request(server).get('/mcp').set('X-Demo-Session', SESSION)).status).toBe(405);
  expect((await request(server).delete('/mcp').set('X-Demo-Session', SESSION)).status).toBe(405);
});

test('only the site may call the tools from a browser', async () => {
  expect((await post(ticketCall({}), { Origin: 'https://evil.example' })).status).toBe(403);
  const allowed = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { Origin: WEB });
  expect(allowed.status).toBe(200);
  expect(allowed.headers['access-control-allow-origin']).toBe(WEB);
});
