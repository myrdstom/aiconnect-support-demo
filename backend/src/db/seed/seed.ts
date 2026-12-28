// Fills the database with the products, customers and orders. It can run again at any time: rows are updated in
// place, purchase dates move so that each order stays as old as its story says, and visitors' cases are kept.

import { getTableColumns, sql } from 'drizzle-orm';
import type { PgTable, PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { daysBefore } from '../../domain/days.ts';
import type { Database } from '../database.ts';
import { customers, orderItems, orders, products } from '../schema.ts';
import background from './background.json' with { type: 'json' };
import { PRODUCTS } from './products.ts';
import { SAMPLE_CUSTOMERS } from './sampleCustomers.ts';

interface SeedRows {
  customers: (typeof customers.$inferInsert)[];
  orders: (typeof orders.$inferInsert)[];
  items: (typeof orderItems.$inferInsert)[];
}

function seedRows(today: string): SeedRows {
  const people = [
    ...SAMPLE_CUSTOMERS,
    ...background.map(({ productIds, ...customer }) => ({
      ...customer, story: null, items: productIds.map((productId) => ({ productId, replacedDaysAgo: undefined })),
    })),
  ];
  const rows: SeedRows = { customers: [], orders: [], items: [] };
  people.forEach(({ name, email, story, orderNumber, purchasedDaysAgo, items }, index) => {
    const customerId = index + 1;
    rows.customers.push({ id: customerId, name, email, sampleStory: story });
    rows.orders.push({ number: orderNumber, customerId, purchasedOn: daysBefore(today, purchasedDaysAgo) });
    for (const { productId, replacedDaysAgo } of items) {
      rows.items.push({
        id: rows.items.length + 1, orderNumber, productId,
        replacedOn: replacedDaysAgo === undefined ? null : daysBefore(today, replacedDaysAgo),
      });
    }
  });
  return rows;
}

// The columns of a row that is already there take the values of the new one.
function newValues<T extends PgTable>(table: T): PgUpdateSetSource<T> {
  return Object.fromEntries(Object.entries(getTableColumns(table))
    .map(([key, column]) => [key, sql.raw(`excluded."${column.name}"`)])) as PgUpdateSetSource<T>;
}

export async function seedDatabase(db: Database, today: string): Promise<void> {
  const rows = seedRows(today);
  await db.transaction(async (tx) => {
    await tx.insert(products).values(PRODUCTS).onConflictDoUpdate({ target: products.id, set: newValues(products) });
    await tx.insert(customers).values(rows.customers)
      .onConflictDoUpdate({ target: customers.id, set: newValues(customers) });
    await tx.insert(orders).values(rows.orders).onConflictDoUpdate({ target: orders.number, set: newValues(orders) });
    await tx.insert(orderItems).values(rows.items)
      .onConflictDoUpdate({ target: orderItems.id, set: newValues(orderItems) });
  });
}
