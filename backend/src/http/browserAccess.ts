// Lets the site's pages read this backend's answers from their own address, and refuses pages from anywhere else.
// Programs outside a browser send no Origin, so this is no login: every rule is still checked behind it.

import type { RequestHandler } from 'express';
import { sendError } from './errors.ts';

const PREFLIGHT_SECONDS = '600';

export function browserAccess(webOrigin: string): RequestHandler {
  return (request, response, next) => {
    const { origin } = request.headers;
    response.vary('Origin');
    if (origin === undefined) {
      next();
      return;
    }
    if (origin !== webOrigin) {
      sendError(response, 'forbidden', 'This site may not use this service.');
      return;
    }
    response.set('Access-Control-Allow-Origin', webOrigin);
    response.set('Access-Control-Expose-Headers', 'Retry-After, Mcp-Session-Id');
    if (request.method === 'OPTIONS') {
      response.set({
        'Access-Control-Allow-Methods': 'GET, POST',
        // The MCP client adds headers of its own, and their names change with the protocol's versions.
        'Access-Control-Allow-Headers': request.get('Access-Control-Request-Headers') ?? '',
        'Access-Control-Max-Age': PREFLIGHT_SECONDS,
      }).status(204).end();
      return;
    }
    next();
  };
}
