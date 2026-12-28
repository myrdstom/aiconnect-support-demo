// The read-only REST API the site's pages load their data from.

import { asc, count, eq, inArray, isNotNull } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Database } from '../db/database.ts';
import { customers, orderItems, orders, products } from '../db/schema.ts';
import { PRODUCTS } from '../db/seed/products.ts';
import type { Guide } from '../guides/guides.ts';
import type { SupportDesk } from '../support/supportDesk.ts';
import { RequestError } from './errors.ts';
import { sessionOf } from './session.ts';

export interface ApiOptions {
  db: Database;
  desk: SupportDesk;
  guides: Guide[];
}

const ORDERS_PER_PAGE = 25;
const MAX_PAGE = 10_000;
const pageNumber = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().min(1).max(MAX_PAGE)).default(1);

// The order the products were written in, which a table does not keep.
const POSITION = new Map(PRODUCTS.map(({ id }, index) => [id, index]));

const guideSummary = ({ slug, title, summary }: Guide) => ({ slug, title, summary });

function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new RequestError('not_found', `There is no such ${what}.`);
  }
  return value;
}

async function ordersPage(db: Database, page: number) {
  const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(orders);
  const rows = await db
    .select({ number: orders.number, customerName: customers.name, purchasedOn: orders.purchasedOn })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .orderBy(asc(orders.number))
    .limit(ORDERS_PER_PAGE)
    .offset((page - 1) * ORDERS_PER_PAGE);
  const items = await db.select({ orderNumber: orderItems.orderNumber, name: products.name }).from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(inArray(orderItems.orderNumber, rows.map(({ number }) => number)))
    .orderBy(asc(orderItems.id));
  const namesOf = (number: string) => items.filter((item) => item.orderNumber === number).map(({ name }) => name);
  return {
    page, pages: Math.ceil(total / ORDERS_PER_PAGE), total,
    orders: rows.map((row) => ({ ...row, products: namesOf(row.number) })),
  };
}

export function createApi({ db, desk, guides }: ApiOptions): Router {
  const api = Router();

  api.get('/products', async (_request, response) => {
    const rows = await db.select().from(products);
    rows.sort((a, b) => POSITION.get(a.id)! - POSITION.get(b.id)!);
    response.json({ products: rows });
  });

  api.get('/products/:id', async (request, response) => {
    const [row] = await db.select().from(products).where(eq(products.id, request.params.id));
    const product = found(row, 'product');
    const helpful = guides.filter(({ productIds }) => productIds.includes(product.id));
    response.json({ product, guides: helpful.map(guideSummary) });
  });

  api.get('/guides', (_request, response) => {
    response.json({ guides: guides.map(guideSummary) });
  });

  api.get('/guides/:slug', (request, response) => {
    response.json({ guide: found(guides.find(({ slug }) => slug === request.params.slug), 'guide') });
  });

  api.get('/sample-customers', async (request, response) => {
    const sessionId = sessionOf(request);
    const rows = await db.select({ customer: customers, orderNumber: orders.number }).from(customers)
      .innerJoin(orders, eq(orders.customerId, customers.id))
      .where(isNotNull(customers.sampleStory))
      .orderBy(asc(customers.id));
    response.json({
      customers: await Promise.all(rows.map(async ({ customer: { name, email, sampleStory }, orderNumber }) => {
        const order = await desk.findOrder({ orderNumber, email }, sessionId);
        return { name, email, story: sampleStory, order: order.ok ? order.value : null };
      })),
    });
  });

  api.get('/orders', async (request, response) => {
    const page = pageNumber.safeParse(request.query.page);
    if (!page.success) {
      throw new RequestError('bad_request', 'The page must be a whole number of 1 or more.');
    }
    response.json(await ordersPage(db, page.data));
  });

  api.get('/cases', async (request, response) => {
    response.json({ cases: await desk.listCases(sessionOf(request)) });
  });

  return api;
}
