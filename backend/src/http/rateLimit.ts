// Limits how many requests one visitor address may send in a minute. The counts are in memory, which is exact while
// one copy of the backend runs. All counts start again together each minute, so the memory they take stays small.

import type { Request, RequestHandler } from 'express';
import { sendError } from './errors.ts';

const WINDOW_MS = 60_000;

// The host's proxy writes the visitor's address in X-Real-IP. Without a proxy, as on a developer's computer, the
// connection has it.
function addressOf(request: Request): string {
  return request.get('X-Real-IP') ?? request.socket.remoteAddress ?? 'unknown';
}

export function rateLimit(requestsPerMinute: number): RequestHandler {
  let counts = new Map<string, number>();
  let startedAt = Date.now();
  return (request, response, next) => {
    const now = Date.now();
    if (now - startedAt >= WINDOW_MS) {
      counts = new Map();
      startedAt = now;
    }
    const address = addressOf(request);
    const count = (counts.get(address) ?? 0) + 1;
    counts.set(address, count);
    if (count > requestsPerMinute) {
      response.set('Retry-After', String(Math.ceil((startedAt + WINDOW_MS - now) / 1000)));
      sendError(response, 'too_many_requests', 'Too many requests. Please wait a minute and try again.');
      return;
    }
    next();
  };
}
