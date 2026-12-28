// The MCP server's address. It is stateless: each request gets a server of its own, so nothing is kept between calls
// and any copy of the backend can answer.

import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Router, json } from 'express';
import { sendError } from '../http/errors.ts';
import { sessionOf } from '../http/session.ts';
import { createMcpServer } from './tools.ts';
import type { ToolContext } from './tools.ts';

const MAX_BODY = '16kb';

export function createMcpRoute(context: Omit<ToolContext, 'sessionId'>): Router {
  const route = Router();

  route.post('/', json({ limit: MAX_BODY }), async (request, response) => {
    const server = createMcpServer({ ...context, sessionId: sessionOf(request) });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    response.on('close', () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(request, response, request.body);
  });

  route.all('/', (_request, response) => {
    response.set('Allow', 'POST');
    sendError(response, 'method_not_allowed', 'Only POST is supported here.');
  });

  return route;
}
