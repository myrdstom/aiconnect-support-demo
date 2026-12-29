// The database a test file runs on: a new one on a real Postgres server when TEST_DATABASE_URL names a server, as in
// CI, and otherwise Postgres inside this process. The second answers one query at a time, so only the first can show
// what happens when requests truly run together.

import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { openDatabase } from './database.ts';
import type { DatabaseConnection } from './database.ts';

export const TEST_SERVER = process.env.TEST_DATABASE_URL;

export interface TestAddress {
  url: string;
  drop: () => Promise<void>;
}

async function onServer(server: string, command: string): Promise<void> {
  const client = new Client({ connectionString: server });
  await client.connect();
  try {
    await client.query(command);
  } finally {
    await client.end();
  }
}

/** Creates an empty database on the server and gives its address. */
export async function createEmptyDatabase(server: string): Promise<TestAddress> {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  await onServer(server, `create database ${name}`);
  const url = new URL(server);
  url.pathname = name;
  return { url: url.href, drop: () => onServer(server, `drop database ${name} with (force)`) };
}

export async function openTestDatabase(): Promise<DatabaseConnection> {
  if (!TEST_SERVER) {
    return openDatabase({});
  }
  const { url, drop } = await createEmptyDatabase(TEST_SERVER);
  const connection = await openDatabase({ url });
  return {
    db: connection.db,
    close: async () => {
      await connection.close();
      await drop();
    },
  };
}
