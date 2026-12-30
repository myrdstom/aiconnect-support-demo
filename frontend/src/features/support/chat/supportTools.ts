// The backend's MCP tools, as the chat calls them.

import { McpToolSource } from '@tensorpass/aiconnect';
import { BACKEND_URL, backendFetch } from '../../../services/backend.ts';
import { recordCall } from '../../developer/recordCall.ts';
import type { ReportCall } from '../../developer/recordCall.ts';

const CREATES_CASE = new Set(['request_replacement', 'create_ticket']);

export interface ToolEvents {
  // A case may have been created.
  onCaseChange: () => void;
  onCall: ReportCall;
}

/** The tools, which report each call and each change they may have made. */
export class SupportTools extends McpToolSource {
  readonly #events: ToolEvents;

  constructor(events: ToolEvents) {
    super(`${BACKEND_URL}/mcp`, 'kestrel-support-site', { fetch: backendFetch });
    this.#events = events;
  }

  override async callTool(...call: Parameters<McpToolSource['callTool']>) {
    const [name, input] = call;
    try {
      return await recordCall({ name, input }, () => super.callTool(...call), this.#events.onCall);
    } finally {
      if (CREATES_CASE.has(name)) {
        this.#events.onCaseChange();
      }
    }
  }
}
