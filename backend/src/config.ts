// The settings the backend reads from its environment.

import { fileURLToPath } from 'node:url';

const LOCAL_DATABASE_FOLDER = fileURLToPath(new URL('../.data', import.meta.url));

export const PORT = Number(process.env.PORT ?? 3001);
// Railway sets DATABASE_URL. Without it, the data is kept in a local folder.
export const DATABASE_LOCATION = { url: process.env.DATABASE_URL, folder: LOCAL_DATABASE_FOLDER };
