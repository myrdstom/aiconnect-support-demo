// The settings the backend reads from its environment.

import { fileURLToPath } from 'node:url';

const LOCAL_DATABASE_FOLDER = fileURLToPath(new URL('../.data', import.meta.url));

export const PORT = Number(process.env.PORT ?? 3001);
// Railway sets DATABASE_URL. Without it, the data is kept in a local folder.
export const DATABASE_LOCATION = {
  url: process.env.DATABASE_URL, folder: process.env.DATABASE_FOLDER ?? LOCAL_DATABASE_FOLDER,
};
// The site's address, whose pages may use this backend.
export const WEB_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
export const REQUESTS_PER_MINUTE = Number(process.env.REQUESTS_PER_MINUTE ?? 120);
