// What a customer can do: find an order, check an item, ask for a replacement and open a ticket. The MCP tools and the
// REST API both go through here, so a rule holds whichever way a request arrives. Answers a customer can act on, such
// as an order that does not match, are returned as results; only faults are thrown.

import { randomInt } from 'node:crypto';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { cases, customers, orderItems, orders, products } from '../db/schema.ts';
import type { Category } from '../db/schema.ts';
import { replacementDecision } from '../domain/replacement.ts';
import type { ReplacementDecision } from '../domain/replacement.ts';

export type RefusalCode = 'order_not_found' | 'item_not_on_order' | 'warranty_ended' | 'already_replaced';
export type Result<T> = { ok: true; value: T } | { ok: false; code: RefusalCode; message: string };

export interface OrderIdentity {
  orderNumber: string;
  email: string;
}

export interface ItemIdentity extends OrderIdentity {
  productId: string;
}

interface CaseRequest {
  summary: string;
  sessionId: string;
  // The same on every copy of one request, so a copy never creates a second case.
  idempotencyKey: string;
}

export interface OrderItemView {
  productId: string;
  name: string;
  category: Category;
  warrantyEndsOn: string;
  inWarranty: boolean;
  replaced: boolean;
}

export interface OrderView {
  number: string;
  customerName: string;
  purchasedOn: string;
  items: OrderItemView[];
}

export type ReplacementCheck = ReplacementDecision
  | { eligible: false; code: 'already_requested'; warrantyEndsOn: string; reason: string };

export interface CreatedCase {
  number: string;
  kind: 'replacement' | 'ticket';
  orderNumber: string;
  // The case was already there, so nothing new was created.
  repeated: boolean;
}

export interface CaseView {
  number: string;
  kind: 'replacement' | 'ticket';
  orderNumber: string;
  productName: string | null;
  summary: string;
  createdAt: string;
}

export interface SupportDesk {
  findOrder: (identity: OrderIdentity, sessionId: string) => Promise<Result<OrderView>>;
  checkReplacement: (item: ItemIdentity, sessionId: string) => Promise<Result<ReplacementCheck>>;
  requestReplacement: (request: ItemIdentity & CaseRequest) => Promise<Result<CreatedCase>>;
  createTicket: (request: OrderIdentity & CaseRequest) => Promise<Result<CreatedCase>>;
  listCases: (sessionId: string) => Promise<CaseView[]>;
  deleteOldCases: () => Promise<number>;
}

const CASE_LIFETIME_MS = 24 * 60 * 60 * 1000;
// Without 0, O, 1 and I, which are easily mistaken when a number is read aloud.
const CASE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CASE_LENGTH = 6;

// One message for a wrong number and a wrong email, so the answer does not tell which orders exist.
const ORDER_NOT_FOUND = {
  ok: false, code: 'order_not_found', message: 'No order matches that order number and email.',
} as const;

function newCaseNumber(kind: CreatedCase['kind']): string {
  const letters = Array.from({ length: CASE_LENGTH }, () => CASE_ALPHABET[randomInt(CASE_ALPHABET.length)]);
  return `${kind === 'replacement' ? 'RPL' : 'TKT'}-${letters.join('')}`;
}

export function createSupportDesk(db: Database, today: () => string): SupportDesk {
  async function orderRows({ orderNumber, email }: OrderIdentity) {
    return db.select({ order: orders, customer: customers, item: orderItems, product: products })
      .from(orders)
      .innerJoin(customers, eq(customers.id, orders.customerId))
      .innerJoin(orderItems, eq(orderItems.orderNumber, orders.number))
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(and(
        eq(orders.number, orderNumber.trim().toUpperCase()), eq(customers.email, email.trim().toLowerCase()),
      ))
      .orderBy(orderItems.id);
  }
  type OrderRow = Awaited<ReturnType<typeof orderRows>>[number];

  const decide = ({ order, item, product }: OrderRow): ReplacementDecision => replacementDecision(
    { purchasedOn: order.purchasedOn, warrantyMonths: product.warrantyMonths, replacedOn: item.replacedOn }, today(),
  );

  const replacementOf = (sessionId: string, itemId: number) => and(
    eq(cases.sessionId, sessionId), eq(cases.orderItemId, itemId), eq(cases.kind, 'replacement'),
  );

  async function replacementCase(sessionId: string, itemId: number): Promise<{ number: string } | undefined> {
    const [found] = await db.select({ number: cases.number }).from(cases).where(replacementOf(sessionId, itemId));
    return found;
  }

  async function findItem(identity: ItemIdentity): Promise<Result<OrderRow>> {
    const rows = await orderRows(identity);
    if (rows.length === 0) {
      return ORDER_NOT_FOUND;
    }
    const row = rows.find(({ product }) => product.id === identity.productId);
    if (!row) {
      const owned = rows.map(({ product }) => product.id).join(', ');
      return {
        ok: false, code: 'item_not_on_order', message: `That product is not on this order. It has: ${owned}.`,
      };
    }
    return { ok: true, value: row };
  }

  // Creates the case, or gives the one that is already there for this request or, for a replacement, for this item.
  // The database's unique indexes decide, so copies that arrive at the same moment cannot both create one.
  async function openCase(
    kind: CreatedCase['kind'], orderNumber: string, itemId: number | null, request: CaseRequest,
  ): Promise<Result<CreatedCase>> {
    const { sessionId, idempotencyKey, summary } = request;
    const [created] = await db.insert(cases)
      .values({
        number: newCaseNumber(kind), kind, sessionId, orderNumber, orderItemId: itemId, summary, idempotencyKey,
      })
      .onConflictDoNothing()
      .returning();
    if (created) {
      return { ok: true, value: { number: created.number, kind, orderNumber, repeated: false } };
    }
    const sameRequest = and(eq(cases.sessionId, sessionId), eq(cases.idempotencyKey, idempotencyKey));
    const [existing] = await db.select().from(cases)
      .where(itemId === null ? sameRequest : or(sameRequest, replacementOf(sessionId, itemId)));
    if (!existing) {
      throw new Error('A case was refused as a copy, but no earlier case was found');
    }
    return {
      ok: true,
      value: { number: existing.number, kind: existing.kind, orderNumber: existing.orderNumber, repeated: true },
    };
  }

  return {
    async findOrder(identity, sessionId) {
      const rows = await orderRows(identity);
      const [first] = rows;
      if (!first) {
        return ORDER_NOT_FOUND;
      }
      const items = await Promise.all(rows.map(async (row): Promise<OrderItemView> => {
        const { warrantyEndsOn } = decide(row);
        return {
          productId: row.product.id, name: row.product.name, category: row.product.category, warrantyEndsOn,
          inWarranty: today() <= warrantyEndsOn,
          replaced: row.item.replacedOn !== null || await replacementCase(sessionId, row.item.id) !== undefined,
        };
      }));
      const { number, purchasedOn } = first.order;
      return { ok: true, value: { number, customerName: first.customer.name, purchasedOn, items } };
    },

    async checkReplacement(identity, sessionId) {
      const found = await findItem(identity);
      if (!found.ok) {
        return found;
      }
      const decision = decide(found.value);
      const existing = await replacementCase(sessionId, found.value.item.id);
      return {
        ok: true,
        value: decision.eligible && existing
          ? {
              eligible: false, code: 'already_requested', warrantyEndsOn: decision.warrantyEndsOn,
              reason: `A replacement was already requested, as case ${existing.number}.`,
            }
          : decision,
      };
    },

    async requestReplacement(request) {
      const found = await findItem(request);
      if (!found.ok) {
        return found;
      }
      const decision = decide(found.value);
      if (!decision.eligible) {
        return { ok: false, code: decision.code, message: decision.reason };
      }
      return openCase('replacement', found.value.order.number, found.value.item.id, request);
    },

    async createTicket(request) {
      const [first] = await orderRows(request);
      return first ? openCase('ticket', first.order.number, null, request) : ORDER_NOT_FOUND;
    },

    async listCases(sessionId) {
      const rows = await db.select({ case: cases, productName: products.name }).from(cases)
        .leftJoin(orderItems, eq(orderItems.id, cases.orderItemId))
        .leftJoin(products, eq(products.id, orderItems.productId))
        .where(eq(cases.sessionId, sessionId))
        .orderBy(desc(cases.createdAt));
      return rows.map(({ case: { number, kind, orderNumber, summary, createdAt }, productName }) => ({
        number, kind, orderNumber, productName, summary, createdAt: createdAt.toISOString(),
      }));
    },

    async deleteOldCases() {
      const deleted = await db.delete(cases).where(lt(cases.createdAt, new Date(Date.now() - CASE_LIFETIME_MS)))
        .returning({ number: cases.number });
      return deleted.length;
    },
  };
}
