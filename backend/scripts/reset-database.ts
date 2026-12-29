// Puts the database back to its starting point: removes every case and seeds the rest again.

import { readConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import { cases } from '../src/db/schema.ts';
import { seedDatabase } from '../src/db/seed/seed.ts';
import { today } from '../src/domain/days.ts';

const { db, close } = await openDatabase(readConfig().database);
await db.delete(cases);
await seedDatabase(db, today());
await close();
console.log('The database is back to its starting point.');
