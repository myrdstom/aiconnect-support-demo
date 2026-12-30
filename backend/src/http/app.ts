// The HTTP application, separate from the process that listens, so tests can call it without opening a port.

import { sql } from 'drizzle-orm';
import express from 'express';
import type { ErrorRequestHandler, Express } from 'express';
import { createCatalogue } from '../catalogue/catalogue.ts';
import type { Database } from '../db/database.ts';
import type { Guide } from '../guides/guides.ts';
import { createGuideSearch } from '../guides/search.ts';
import { createMcpRoute } from '../mcp/route.ts';
import type { SupportDesk } from '../support/supportDesk.ts';
import { createApi } from './api.ts';
import { browserAccess } from './browserAccess.ts';
import { RequestError, bodyError, sendError } from './errors.ts';
import { rateLimit } from './rateLimit.ts';

export interface AppOptions {
  db: Database;
  desk: SupportDesk;
  guides: Guide[];
  // The address of the site whose pages may use this backend.
  webOrigin: string;
  requestsPerMinute: number;
  logError?: (error: unknown) => void;
}

export function createApp(options: AppOptions): Express {
  const { db, desk, guides, webOrigin, requestsPerMinute, logError = console.error } = options;
  const app = express();
  app.disable('x-powered-by');

  // Ahead of the limits, since the host asks often and from one address.
  app.get('/health', async (_request, response) => {
    try {
      await db.execute(sql`select 1`);
      response.json({ status: 'ok' });
    } catch (error) {
      logError(error);
      response.status(503).json({ status: 'database unavailable' });
    }
  });

  app.use(browserAccess(webOrigin), rateLimit(requestsPerMinute));
  app.use('/api', createApi({ catalogue: createCatalogue(db), desk, guides }));
  app.use('/mcp', createMcpRoute({ desk, guides, searchGuides: createGuideSearch(guides), webOrigin }));

  app.use((_request, response) => sendError(response, 'not_found', 'Nothing exists at this address.'));

  const answerError: ErrorRequestHandler = (error, _request, response, next) => {
    const known = error instanceof RequestError ? error : bodyError(error);
    if (response.headersSent) {
      next(error);
    } else if (known) {
      sendError(response, known.code, known.message);
    } else {
      logError(error);
      sendError(response, 'server_error', 'Something went wrong on our side.');
    }
  };
  app.use(answerError);

  return app;
}
