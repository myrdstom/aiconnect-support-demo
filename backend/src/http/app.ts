// The HTTP application, separate from the process that listens, so tests can call it without opening a port.

import express from 'express';
import type { Express } from 'express';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.use((_request, response) => {
    response.status(404).json({ error: { code: 'not_found', message: 'Nothing exists at this address.' } });
  });

  return app;
}
