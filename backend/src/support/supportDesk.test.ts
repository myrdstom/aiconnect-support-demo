import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import type { DatabaseConnection } from '../db/database.ts';
import { cases } from '../db/schema.ts';
import { seedDatabase } from '../db/seed/seed.ts';
import { openTestDatabase } from '../db/testDatabase.ts';
import { createSupportDesk } from './supportDesk.ts';
import type { SupportDesk } from './supportDesk.ts';

const TODAY = '2026-12-28';
const SESSION = '11111111-1111-4111-8111-111111111111';
const OTHER_SESSION = '22222222-2222-4222-8222-222222222222';
const MAYA = { orderNumber: 'KA-1001', email: 'maya.chen@example.com' };
const TOM = { orderNumber: 'KA-1002', email: 'tom.okafor@example.com' };
const NOT_FOUND = { ok: false, code: 'order_not_found', message: 'No order matches that order number and email.' };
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

const replacement = (changes = {}) => ({
  ...MAYA, productId: 'kestrel-one', summary: 'It does not charge', sessionId: SESSION,
  idempotencyKey: crypto.randomUUID(), ...changes,
});
const storedCases = () => connection.db.select().from(cases);

test('an order is found by its number and email, however they are typed', async () => {
  const found = await desk.findOrder({ orderNumber: ' ka-1001 ', email: 'Maya.Chen@Example.com ' }, SESSION);
  expect(found).toEqual({
    ok: true,
    value: {
      number: 'KA-1001', customerName: 'Maya Chen', purchasedOn: '2026-08-30',
      items: [{
        productId: 'kestrel-one', name: 'Kestrel One', category: 'headphones', warrantyEndsOn: '2028-08-30',
        inWarranty: true, replaced: false,
      }],
    },
  });
});

test('a wrong number and a wrong email get the same answer', async () => {
  expect(await desk.findOrder({ ...MAYA, orderNumber: 'KA-9999' }, SESSION)).toEqual(NOT_FOUND);
  expect(await desk.findOrder({ ...MAYA, email: TOM.email }, SESSION)).toEqual(NOT_FOUND);
});

test('an item in warranty can be replaced, and one out of warranty cannot', async () => {
  expect(await desk.checkReplacement({ ...MAYA, productId: 'kestrel-one' }, SESSION))
    .toMatchObject({ ok: true, value: { eligible: true } });
  expect(await desk.checkReplacement({ ...TOM, productId: 'kestrel-buds' }, SESSION))
    .toMatchObject({ ok: true, value: { eligible: false, code: 'warranty_ended' } });
});

test('a product that is not on the order is named as the problem', async () => {
  expect(await desk.checkReplacement({ ...MAYA, productId: 'kestrel-tower' }, SESSION)).toEqual({
    ok: false, code: 'item_not_on_order', message: 'That product is not on this order. It has: kestrel-one.',
  });
});

test('a replacement creates a case the visitor can see', async () => {
  const created = await desk.requestReplacement(replacement());
  expect(created).toMatchObject({ ok: true, value: { kind: 'replacement', orderNumber: 'KA-1001', repeated: false } });
  const [listed] = await desk.listCases(SESSION);
  expect(listed).toMatchObject({ productName: 'Kestrel One', summary: 'It does not charge' });
  expect(listed!.number).toMatch(/^RPL-[A-Z0-9]{6}$/);
});

test('the rules are checked again when a replacement is requested', async () => {
  const refused = await desk.requestReplacement(replacement({ ...TOM, productId: 'kestrel-buds' }));
  expect(refused).toMatchObject({ ok: false, code: 'warranty_ended' });
  expect(await storedCases()).toHaveLength(0);
});

test('copies of one request sent at the same moment create one case', async () => {
  const request = replacement();
  const answers = await Promise.all([1, 2, 3].map(() => desk.requestReplacement(request)));
  expect(new Set(answers.map((answer) => answer.ok && answer.value.number)).size).toBe(1);
  expect(answers.filter((answer) => answer.ok && !answer.value.repeated)).toHaveLength(1);
  expect(await storedCases()).toHaveLength(1);
});

test('asking again for the same item gives the case that exists', async () => {
  const first = await desk.requestReplacement(replacement());
  const second = await desk.requestReplacement(replacement());
  expect(first.ok && second.ok && first.value.number === second.value.number && second.value.repeated).toBe(true);
  expect(await desk.checkReplacement({ ...MAYA, productId: 'kestrel-one' }, SESSION))
    .toMatchObject({ ok: true, value: { eligible: false, code: 'already_requested' } });
});

test('one visitor\'s replacement neither blocks another visitor nor shows to them', async () => {
  await desk.requestReplacement(replacement());
  expect(await desk.listCases(OTHER_SESSION)).toEqual([]);
  expect(await desk.requestReplacement(replacement({ sessionId: OTHER_SESSION })))
    .toMatchObject({ ok: true, value: { repeated: false } });
});

test('a ticket can be opened for an item out of warranty, and a copy of the request opens one', async () => {
  const request = { ...TOM, summary: 'Can it be repaired?', sessionId: SESSION, idempotencyKey: 'one' };
  const [first, copy] = [await desk.createTicket(request), await desk.createTicket(request)];
  expect(first).toMatchObject({ ok: true, value: { kind: 'ticket', repeated: false } });
  expect(copy).toEqual({ ok: true, value: { ...(first.ok && first.value), repeated: true } });
  expect(first.ok && first.value.number).toMatch(/^TKT-/);
});

test('cases older than 24 hours are deleted', async () => {
  const [old, recent] = [await desk.requestReplacement(replacement()),
    await desk.createTicket({ ...MAYA, summary: 'Hello', sessionId: SESSION, idempotencyKey: 'x' })];
  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  await connection.db.update(cases).set({ createdAt: hoursAgo(25) })
    .where(eq(cases.number, old.ok ? old.value.number : ''));
  await connection.db.update(cases).set({ createdAt: hoursAgo(23) })
    .where(eq(cases.number, recent.ok ? recent.value.number : ''));
  expect(await desk.deleteOldCases()).toBe(1);
  expect((await storedCases()).map(({ number }) => number)).toEqual([recent.ok && recent.value.number]);
});
