// What the site's pages show: the products, the sample customers and the list of orders. Nothing here changes data.

import { asc, count, eq, inArray, isNotNull } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { customers, orderItems, orders, products } from '../db/schema.ts';
import { PRODUCTS } from '../db/seed/products.ts';

export type Catalogue = ReturnType<typeof createCatalogue>;

const ORDERS_PER_PAGE = 25;

// The order the products were written in, which a table does not keep.
const POSITION = new Map(PRODUCTS.map(({ id }, index) => [id, index]));

export function createCatalogue(db: Database) {
  return {
    async listProducts() {
      const rows = await db.select().from(products);
      return rows.sort((a, b) => POSITION.get(a.id)! - POSITION.get(b.id)!);
    },

    async findProduct(id: string) {
      const [product] = await db.select().from(products).where(eq(products.id, id));
      return product;
    },

    async listSampleCustomers() {
      return db
        .select({
          name: customers.name, email: customers.email, story: customers.sampleStory, orderNumber: orders.number,
        })
        .from(customers)
        .innerJoin(orders, eq(orders.customerId, customers.id))
        .where(isNotNull(customers.sampleStory))
        .orderBy(asc(customers.id));
    },

    async listOrders(page: number) {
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
    },
  };
}
