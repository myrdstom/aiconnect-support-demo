import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { DatabaseConnection } from './database.ts';
import { cases, orderItems } from './schema.ts';
import { seedDatabase } from './seed/seed.ts';
import { openTestDatabase } from './testDatabase.ts';

const SESSION = '11111111-1111-4111-8111-111111111111';
const OTHER_SESSION = '22222222-2222-4222-8222-222222222222';
let connection: DatabaseConnection;
let itemId: number;

beforeAll(async () => {
  connection = await openTestDatabase();
  await seedDatabase(connection.db, '2026-12-28');
  itemId = (await connection.db.select().from(orderItems).limit(1))[0]!.id;
});
beforeEach(async () => {
  await connection.db.delete(cases);
});
afterAll(() => connection.close());

type NewCase = typeof cases.$inferInsert;
const add = (values: Partial<NewCase>) => connection.db.insert(cases).values({
  number: crypto.randomUUID(), kind: 'replacement', sessionId: SESSION, orderNumber: 'KA-1001', orderItemId: itemId,
  summary: 'It does not charge', idempotencyKey: crypto.randomUUID(), ...values,
});
const refusal = (constraint: string) => ({ cause: expect.objectContaining({ constraint }) });

test('one item gets one replacement in a session', async () => {
  await add({});
  await expect(add({})).rejects.toMatchObject(refusal('one_replacement_per_item'));
});

test('another visitor can replace the same item', async () => {
  await add({});
  await add({ sessionId: OTHER_SESSION });
  expect(await connection.db.select().from(cases)).toHaveLength(2);
});

test('one item can have several tickets', async () => {
  await add({ kind: 'ticket' });
  await add({ kind: 'ticket' });
  expect(await connection.db.select().from(cases)).toHaveLength(2);
});

test('a repeated request cannot create a second case', async () => {
  await add({ kind: 'ticket', idempotencyKey: 'same' });
  await expect(add({ kind: 'ticket', idempotencyKey: 'same' })).rejects.toMatchObject(refusal('one_case_per_request'));
});

test('a replacement must name its item', async () => {
  await expect(add({ orderItemId: null })).rejects.toMatchObject(refusal('replacement_names_item'));
});
