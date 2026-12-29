// What only a real Postgres server can show. Skipped without one; see TEST_DATABASE_URL in the README.

import { sql } from 'drizzle-orm';
import { Client } from 'pg';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createSupportDesk } from '../support/supportDesk.ts';
import { openDatabase } from './database.ts';
import type { DatabaseConnection } from './database.ts';
import { cases, products } from './schema.ts';
import { seedDatabase } from './seed/seed.ts';
import { TEST_SERVER, createEmptyDatabase } from './testDatabase.ts';
import type { TestAddress } from './testDatabase.ts';

const TODAY = '2026-12-28';
const SESSION = '11111111-1111-4111-8111-111111111111';
const COPIES = 20;
const REQUEST = {
  orderNumber: 'KA-1001', email: 'maya.chen@example.com', productId: 'kestrel-one', summary: 'It does not charge',
  sessionId: SESSION,
};

describe.skipIf(!TEST_SERVER)('on a real Postgres server', () => {
  let address: TestAddress;
  let connections: DatabaseConnection[];

  const open = async () => {
    const connection = await openDatabase({ url: address.url });
    connections.push(connection);
    return connection;
  };
  beforeEach(async () => {
    connections = [];
    address = await createEmptyDatabase(TEST_SERVER!);
  });
  afterEach(async () => {
    await Promise.all(connections.map(({ close }) => close()));
    await address.drop();
  });

  test.each([
    ['copies of one request', () => 'one-key'],
    ['separate requests for one item', () => crypto.randomUUID()],
  ])('%s that arrive together create one replacement', async (_name, keyOf) => {
    const { db } = await open();
    await seedDatabase(db, TODAY);
    const desk = createSupportDesk(db, () => TODAY);
    const answers = await Promise.all(Array.from({ length: COPIES }, () => (
      desk.requestReplacement({ ...REQUEST, idempotencyKey: keyOf() })
    )));
    const [stored, ...others] = await db.select().from(cases);
    expect(others).toEqual([]);
    expect(answers.every((answer) => answer.ok && answer.value.number === stored!.number)).toBe(true);
    expect(answers.filter((answer) => answer.ok && !answer.value.repeated)).toHaveLength(1);
  });

  test('backends that start together on an empty database all come up', async () => {
    const started = await Promise.all(Array.from({ length: 4 }, open));
    await Promise.all(started.map(({ db }) => seedDatabase(db, TODAY)));
    expect(await started[0]!.db.$count(products)).toBe(30);
  });

  test('a backend outlives the loss of its database connections', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db } = await open();
    // The pool holds a connection only once it was used.
    await db.execute(sql`select 1`);
    const client = new Client({ connectionString: address.url });
    await client.connect();
    await client.query(`select pg_terminate_backend(pid) from pg_stat_activity
      where datname = current_database() and pid <> pg_backend_pid()`);
    await client.end();
    await expect.poll(() => db.execute(sql`select 1`).then(() => 'answers', () => 'fails')).toBe('answers');
    expect(log).toHaveBeenCalledWith('An idle database connection was lost:', expect.any(String));
    log.mockRestore();
  });
});
