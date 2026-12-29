// Starts the backend: opens the database, seeds it for today and listens on the port the host chose. Every hour it
// deletes old cases and moves the orders' dates to the current day.

import { readConfig } from './config.ts';
import { openDatabase } from './db/database.ts';
import { seedDatabase } from './db/seed/seed.ts';
import { today } from './domain/days.ts';
import { loadGuides } from './guides/guides.ts';
import { createApp } from './http/app.ts';
import { createSupportDesk } from './support/supportDesk.ts';

const HOUR_MS = 60 * 60 * 1000;

const { port, database, webOrigin, requestsPerMinute } = readConfig();
const { db, close } = await openDatabase(database);
const desk = createSupportDesk(db, today);

async function tidy(): Promise<void> {
  await seedDatabase(db, today());
  await desk.deleteOldCases();
}
await tidy();
const tidying = setInterval(() => {
  tidy().catch((error: unknown) => console.error('The hourly tidy failed', error));
}, HOUR_MS);

const app = createApp({ db, desk, guides: loadGuides(), webOrigin, requestsPerMinute });
const server = app.listen(port, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Backend listening on port ${port}`);
});

// Lets requests in progress finish when the host replaces this process with a new version.
function shutDown(): void {
  clearInterval(tidying);
  server.close(() => void close());
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
