// The tables. Rules that must hold whatever the code does, such as one replacement per item, are constraints here.

import { sql } from 'drizzle-orm';
import { check, date, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const CATEGORIES = [
  'headphones', 'earbuds', 'portable-speakers', 'home-speakers', 'microphones', 'accessories',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const productCategory = pgEnum('product_category', CATEGORIES);
export const caseKind = pgEnum('case_kind', ['replacement', 'ticket']);

export const products = pgTable('products', {
  id: text().primaryKey(),
  name: text().notNull().unique(),
  category: productCategory().notNull(),
  priceCents: integer('price_cents').notNull(),
  warrantyMonths: integer('warranty_months').notNull(),
  description: text().notNull(),
  specs: jsonb().$type<Record<string, string>>().notNull(),
});

export const customers = pgTable('customers', {
  id: integer().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  // What a sample customer is there to show. Background customers have none.
  sampleStory: text('sample_story'),
});

export const orders = pgTable('orders', {
  number: text().primaryKey(),
  customerId: integer('customer_id').notNull().references(() => customers.id),
  purchasedOn: date('purchased_on').notNull(),
});

export const orderItems = pgTable('order_items', {
  id: integer().primaryKey(),
  orderNumber: text('order_number').notNull().references(() => orders.number),
  productId: text('product_id').notNull().references(() => products.id),
  // Set when the item was replaced before any demo visitor arrived.
  replacedOn: date('replaced_on'),
});

export const cases = pgTable('cases', {
  number: text().primaryKey(),
  kind: caseKind().notNull(),
  sessionId: uuid('session_id').notNull(),
  orderNumber: text('order_number').notNull().references(() => orders.number),
  orderItemId: integer('order_item_id').references(() => orderItems.id),
  summary: text().notNull(),
  // The key AI Connect gives each tool call, the same on every copy of a request the browser sends again.
  idempotencyKey: text('idempotency_key').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('one_case_per_request').on(table.sessionId, table.idempotencyKey),
  uniqueIndex('one_replacement_per_item').on(table.sessionId, table.orderItemId)
    .where(sql`${table.kind} = 'replacement'`),
  check('replacement_names_item', sql`${table.kind} <> 'replacement' or ${table.orderItemId} is not null`),
]);
