// Opens the database and brings its tables up to date: Postgres when a URL is given, as on Railway, and otherwise
// PGlite, which runs Postgres inside this process, in a folder or, without one, in memory.

import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migratePostgres } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Client, Pool } from 'pg';

export type Database = PgDatabase<PgQueryResultHKT>;

export interface DatabaseConnection {
  db: Database;
  close: () => Promise<void>;
}

const migrationsFolder = fileURLToPath(new URL('../../migrations', import.meta.url));

// Any number does, as long as nothing else in this database locks the same one.
const MIGRATION_LOCK = 20_261_229;
const CONNECT_TIMEOUT_MS = 5_000;

// While a new version replaces the old one, two backends can start at once. The second waits here for the first, then
// finds the tables up to date. The lock ends with the connection, so a backend that stops half way does not keep it.
async function migrateOneAtATime(url: string): Promise<void> {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: CONNECT_TIMEOUT_MS });
  await client.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await migratePostgres(drizzlePostgres(client), { migrationsFolder });
  } finally {
    await client.end();
  }
}

export async function openDatabase({ url, folder }: { url?: string; folder?: string }): Promise<DatabaseConnection> {
  if (url) {
    await migrateOneAtATime(url);
    const pool = new Pool({ connectionString: url, connectionTimeoutMillis: CONNECT_TIMEOUT_MS });
    // The database closes idle connections when it restarts. The pool opens new ones for the next requests, but
    // without a listener this event would stop the process.
    pool.on('error', (error) => console.error('An idle database connection was lost:', error.message));
    return { db: drizzlePostgres(pool), close: () => pool.end() };
  }
  const client = await PGlite.create(folder);
  const db = drizzlePglite(client);
  await migratePglite(db, { migrationsFolder });
  return { db, close: () => client.close() };
}
