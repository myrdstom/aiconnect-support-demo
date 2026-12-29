import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { warrantyEndsOn } from '../../domain/warranty.ts';
import type { DatabaseConnection } from '../database.ts';
import { cases, customers, orderItems, orders, products } from '../schema.ts';
import { openTestDatabase } from '../testDatabase.ts';
import background from './background.json' with { type: 'json' };
import { generateBackground } from './generateBackground.ts';
import { PRODUCTS } from './products.ts';
import { SAMPLE_CUSTOMERS } from './sampleCustomers.ts';
import { seedDatabase } from './seed.ts';

const TODAY = '2026-12-28';
let connection: DatabaseConnection;

beforeAll(async () => {
  connection = await openTestDatabase();
  await seedDatabase(connection.db, TODAY);
});
afterAll(() => connection.close());

const everything = async () => ({
  products: await connection.db.select().from(products).orderBy(products.id),
  customers: await connection.db.select().from(customers).orderBy(customers.id),
  orders: await connection.db.select().from(orders).orderBy(orders.number),
  items: await connection.db.select().from(orderItems).orderBy(orderItems.id),
});

test('there are 30 products, five in each of six categories', async () => {
  const counts = await connection.db
    .select({ category: products.category, count: sql<number>`count(*)::int` })
    .from(products).groupBy(products.category);
  expect(counts).toHaveLength(6);
  expect(counts.every(({ count }) => count === 5)).toBe(true);
  expect(new Set(PRODUCTS.map(({ name }) => name)).size).toBe(30);
});

test('there are 6 sample customers and 200 background customers, all with safe emails', async () => {
  const rows = await connection.db.select().from(customers);
  expect(rows.filter(({ sampleStory }) => sampleStory !== null)).toHaveLength(6);
  expect(rows).toHaveLength(206);
  expect(rows.every(({ email }) => email.endsWith('@example.com'))).toBe(true);
});

test('seeding twice gives the same data', async () => {
  const first = await everything();
  await seedDatabase(connection.db, TODAY);
  expect(await everything()).toEqual(first);
});

test('seeding on a later day moves the purchases and keeps visitors\' cases', async () => {
  const [item] = await connection.db.select().from(orderItems).where(eq(orderItems.orderNumber, 'KA-1001'));
  await connection.db.insert(cases).values({
    number: 'TKT-KEEPME', kind: 'ticket', sessionId: crypto.randomUUID(), orderNumber: 'KA-1001',
    orderItemId: item!.id, summary: 'Keep me', idempotencyKey: 'keep',
  });
  await seedDatabase(connection.db, '2027-01-07');
  const [order] = await connection.db.select().from(orders).where(eq(orders.number, 'KA-1001'));
  expect(order!.purchasedOn).toBe('2026-09-09');
  expect(await connection.db.select().from(cases)).toHaveLength(1);
  await connection.db.delete(cases);
  await seedDatabase(connection.db, TODAY);
});

test('each sample customer\'s items are in or out of warranty as their story says', () => {
  const months = new Map(PRODUCTS.map(({ id, warrantyMonths }) => [id, warrantyMonths]));
  for (const { items, purchasedDaysAgo } of SAMPLE_CUSTOMERS) {
    const purchased = new Date(Date.parse(TODAY) - purchasedDaysAgo * 86_400_000).toISOString().slice(0, 10);
    for (const { productId, inWarranty } of items) {
      expect(warrantyEndsOn(purchased, months.get(productId)!) >= TODAY, productId).toBe(inWarranty);
    }
  }
});

test('the background file is what the generator writes', () => {
  expect(generateBackground()).toEqual(background);
});
