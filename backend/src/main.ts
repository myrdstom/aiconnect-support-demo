// Starts the backend: opens the database, seeds it for today and listens on the port the host chose.

import { DATABASE_LOCATION, PORT } from './config.ts';
import { openDatabase } from './db/database.ts';
import { seedDatabase } from './db/seed/seed.ts';
import { today } from './domain/days.ts';
import { createApp } from './http/app.ts';

const { db, close } = await openDatabase(DATABASE_LOCATION);
await seedDatabase(db, today());

const server = createApp().listen(PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Backend listening on port ${PORT}`);
});

// Lets requests in progress finish when the host replaces this process with a new version.
function shutDown(): void {
  server.close(() => void close());
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
