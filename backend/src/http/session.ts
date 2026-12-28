// The visitor's session: a random ID their browser made, which keeps one visitor's cases apart from another's.

import type { Request } from 'express';
import { z } from 'zod';
import { RequestError } from './errors.ts';

export const SESSION_HEADER = 'X-Demo-Session';
const sessionId = z.uuid();

export function sessionOf(request: Request): string {
  const parsed = sessionId.safeParse(request.get(SESSION_HEADER));
  if (!parsed.success) {
    throw new RequestError('bad_request', `The ${SESSION_HEADER} header must be a UUID.`);
  }
  return parsed.data;
}
