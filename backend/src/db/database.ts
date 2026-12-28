// Opens the database and brings its tables up to date: Postgres when a URL is given, as on Railway, and otherwise
// PGlite, which runs Postgres inside this process, in a folder or, without one, in memory.

import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migratePostgres } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';

export type Database = PgDatabase<PgQueryResultHKT>;

export interface DatabaseConnection {
  db: Database;
  close: () => Promise<void>;
}

const migrationsFolder = fileURLToPath(new URL('../../migrations', import.meta.url));

export async function openDatabase({ url, folder }: { url?: string; folder?: string }): Promise<DatabaseConnection> {
  if (url) {
    const pool = new Pool({ connectionString: url });
    const db = drizzlePostgres(pool);
    await migratePostgres(db, { migrationsFolder });
    return { db, close: () => pool.end() };
  }
  const client = await PGlite.create(folder);
  const db = drizzlePglite(client);
  await migratePglite(db, { migrationsFolder });
  return { db, close: () => client.close() };
}
