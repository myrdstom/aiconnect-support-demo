// The one shape every error answer has: a code for programs and a message for people.

import type { Response } from 'express';

const STATUS = {
  bad_request: 400, forbidden: 403, not_found: 404, method_not_allowed: 405, too_large: 413, too_many_requests: 429,
  server_error: 500,
} as const;
export type ErrorCode = keyof typeof STATUS;

export function sendError(response: Response, code: ErrorCode, message: string): void {
  response.status(STATUS[code]).json({ error: { code, message } });
}

/** An error whose message the visitor may read. */
export class RequestError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** What went wrong with a body Express could not read, or null for any other error. */
export function bodyError(error: unknown): RequestError | null {
  const type = (error as { type?: unknown } | null)?.type;
  if (type === 'entity.too.large') {
    return new RequestError('too_large', 'The request is too large.');
  }
  return type === 'entity.parse.failed' ? new RequestError('bad_request', 'The request is not valid JSON.') : null;
}
