// The backend's MCP tools, as the chat calls them.

import { McpToolSource } from '@tensorpass/aiconnect';
import { BACKEND_URL, backendFetch } from '../backend.ts';

const CREATES_CASE = new Set(['request_replacement', 'create_ticket']);

/** The tools, with a call to `onCaseChange` after each one that may have created a case. */
export class SupportTools extends McpToolSource {
  readonly #onCaseChange: () => void;

  constructor(onCaseChange: () => void) {
    super(`${BACKEND_URL}/mcp`, 'kestrel-support-site', { fetch: backendFetch });
    this.#onCaseChange = onCaseChange;
  }

  override async callTool(...call: Parameters<McpToolSource['callTool']>) {
    try {
      return await super.callTool(...call);
    } finally {
      if (CREATES_CASE.has(call[0])) {
        this.#onCaseChange();
      }
    }
  }
}
