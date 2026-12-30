import { afterAll, beforeAll, expect, test } from 'vitest';
import type { DatabaseConnection } from '../db/database.ts';
import { PRODUCTS } from '../db/seed/products.ts';
import { SAMPLE_CUSTOMERS } from '../db/seed/sampleCustomers.ts';
import { seedDatabase } from '../db/seed/seed.ts';
import { openTestDatabase } from '../db/testDatabase.ts';
import { createCatalogue } from './catalogue.ts';
import type { Catalogue } from './catalogue.ts';

let connection: DatabaseConnection;
let catalogue: Catalogue;

beforeAll(async () => {
  connection = await openTestDatabase();
  await seedDatabase(connection.db, '2026-12-28');
  catalogue = createCatalogue(connection.db);
});
afterAll(() => connection.close());

test('products come in the order they were written', async () => {
  expect((await catalogue.listProducts()).map(({ id }) => id)).toEqual(PRODUCTS.map(({ id }) => id));
});

test('a product is found by its id, and an unknown id finds nothing', async () => {
  expect(await catalogue.findProduct('kestrel-one')).toMatchObject({ name: 'Kestrel One' });
  expect(await catalogue.findProduct('nothing')).toBeUndefined();
});

test('orders come a page at a time, each once, with the names of their products', async () => {
  const first = await catalogue.listOrders(1);
  expect(first.orders[0]).toMatchObject({ number: 'KA-1001', customerName: 'Maya Chen', products: ['Kestrel One'] });
  const laterPages = Array.from({ length: first.pages - 1 }, (_, index) => index + 2);
  const rest = await Promise.all(laterPages.map((page) => catalogue.listOrders(page)));
  const numbers = [first, ...rest].flatMap(({ orders }) => orders.map(({ number }) => number));
  expect(numbers).toHaveLength(first.total);
  expect(new Set(numbers).size).toBe(first.total);
  expect(numbers).toEqual(numbers.toSorted());
});

test('a page after the last one is empty', async () => {
  expect((await catalogue.listOrders(9999)).orders).toEqual([]);
});

test('only the sample customers are listed, each with an order', async () => {
  const customers = await catalogue.listSampleCustomers();
  expect(customers).toHaveLength(SAMPLE_CUSTOMERS.length);
  expect(customers[0]).toMatchObject({ name: 'Maya Chen', email: 'maya.chen@example.com', orderNumber: 'KA-1001' });
  expect(customers.every(({ story }) => story)).toBe(true);
});
