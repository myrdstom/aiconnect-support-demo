// The settings the backend reads from its environment.

import { fileURLToPath } from 'node:url';

const LOCAL_DATABASE_FOLDER = fileURLToPath(new URL('../.data', import.meta.url));

type Environment = Record<string, string | undefined>;

export interface Config {
  port: number;
  // Postgres when there is a URL. Without one, the data is kept in a local folder.
  database: { url: string | undefined; folder: string };
  // The site's address, whose pages may use this backend.
  webOrigin: string;
  requestsPerMinute: number;
}

// A live backend that fell back to the local settings would lose its data or refuse every visitor, so it stops here.
function checkLive({ DATABASE_URL, WEB_ORIGIN }: Environment): void {
  if (!DATABASE_URL) {
    throw new Error('Set DATABASE_URL to the address of the Postgres database.');
  }
  if (!WEB_ORIGIN || !/^https:\/\/[^/]+$/.test(WEB_ORIGIN)) {
    throw new Error('Set WEB_ORIGIN to the site\'s address, such as https://support.example, with no slash at the end.');
  }
}

export function readConfig(env: Environment = process.env): Config {
  if (env.NODE_ENV === 'production') {
    checkLive(env);
  }
  return {
    port: Number(env.PORT ?? 3001),
    database: { url: env.DATABASE_URL, folder: env.DATABASE_FOLDER ?? LOCAL_DATABASE_FOLDER },
    webOrigin: env.WEB_ORIGIN ?? 'http://localhost:5173',
    requestsPerMinute: Number(env.REQUESTS_PER_MINUTE ?? 120),
  };
}
