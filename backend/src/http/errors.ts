// The one shape every error answer has: a code for programs and a message for people.

import type { Response } from 'express';

const STATUS = { bad_request: 400, forbidden: 403, not_found: 404, too_many_requests: 429, server_error: 500 } as const;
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
