// The tools a visitor's AI can call. They describe the support desk to the model and check its input; the rules
// themselves live in the support desk, so nothing the model writes can change them.

import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { Guide } from '../guides/guides.ts';
import type { GuideSearch } from '../guides/search.ts';
import type { Result, SupportDesk } from '../support/supportDesk.ts';

export interface ToolContext {
  desk: SupportDesk;
  guides: Guide[];
  searchGuides: GuideSearch;
  webOrigin: string;
  sessionId: string;
}

// The key under which AI Connect sends the same value with every copy of one call.
const IDEMPOTENCY_KEY = 'app.tensorpass/idempotencyKey';
const MAX_TEXT = 1000;
const READS = { readOnlyHint: true, openWorldHint: false };
const WRITES = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

const freeText = z.string().trim().min(1).max(MAX_TEXT);
const identity = {
  orderNumber: z.string().trim().min(1).max(20).describe('The order number, such as KA-1001.'),
  email: z.string().trim().pipe(z.email().max(254)).describe('The email address the order was placed with.'),
};
const productId = z.string().max(50).describe('The productId of the item, as lookup_order gives it.');

const json = (value: unknown): CallToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });
const refusal = (message: string): CallToolResult => ({ content: [{ type: 'text', text: message }], isError: true });
const answer = <T>(result: Result<T>, extra = {}): CallToolResult => (
  result.ok ? json({ ...result.value, ...extra }) : refusal(result.message)
);

// A client that sends no key gets a new one, so each of its calls stands alone.
function requestKey(meta: Record<string, unknown> | undefined): string {
  const key = meta?.[IDEMPOTENCY_KEY];
  return typeof key === 'string' && key !== '' ? key : randomUUID();
}

function registerReadingTools(server: McpServer, { desk, guides, searchGuides, webOrigin, sessionId }: ToolContext) {
  const products = new Set(guides.flatMap(({ productIds }) => productIds));

  server.registerTool('lookup_order', {
    title: 'Find an order',
    description: 'Finds a customer\'s order by its number and email. Gives the purchase date and, for each item, its '
      + 'productId, warranty end date and whether it was replaced. Call it before the other order tools.',
    inputSchema: identity,
    annotations: READS,
  }, async (order) => answer(await desk.findOrder(order, sessionId)));

  server.registerTool('search_guides', {
    title: 'Search the help guides',
    description: 'Finds up to three help guide sections for a problem, with the full text and a link to each. Call it '
      + 'before giving any troubleshooting steps, and give only steps it returns.',
    inputSchema: {
      problem: z.string().trim().min(1).max(200)
        .describe('The problem in a few plain words, such as "headphones will not charge".'),
      productId: productId.optional().describe('Limits the search to guides about this product.'),
    },
    annotations: READS,
  }, ({ problem, productId: product }) => {
    if (product !== undefined && !products.has(product)) {
      return refusal('There is no such product. Use a productId from lookup_order, or leave it out.');
    }
    const sections = searchGuides(problem, { productId: product }).map(({ guide, section }) => ({
      guide: guide.title, heading: section.heading, text: section.body,
      url: `${webOrigin}/guides/${guide.slug}#${section.anchor}`,
    }));
    return json(sections.length > 0 ? { sections } : {
      sections, note: 'No guide covers this. Try once with other words, then offer a support ticket.',
    });
  });

  server.registerTool('check_replacement', {
    title: 'Check for a replacement',
    description: 'Says whether an item can be replaced, and why. The decision is final: explain the reason, and offer a '
      + 'support ticket when the answer is no.',
    inputSchema: { ...identity, productId },
    annotations: READS,
  }, async (item) => answer(await desk.checkReplacement(item, sessionId)));
}

function registerWritingTools(server: McpServer, { desk, sessionId }: ToolContext) {
  server.registerTool('request_replacement', {
    title: 'Request a replacement',
    description: 'Creates a simulated replacement for a faulty item. Call it only once check_replacement says the item '
      + 'is eligible and the customer wants it. Gives the case number.',
    inputSchema: {
      ...identity, productId, fault: freeText.describe('What is wrong with the item, in the customer\'s words.'),
    },
    annotations: WRITES,
  }, async ({ fault, ...item }, { _meta }) => answer(
    await desk.requestReplacement({ ...item, summary: fault, sessionId, idempotencyKey: requestKey(_meta) }),
    { simulated: true },
  ));

  server.registerTool('create_ticket', {
    title: 'Open a support ticket',
    description: 'Opens a simulated support ticket for the support team. Use it when the guides do not help and a '
      + 'replacement is not possible, or when the customer asks for a person. Gives the ticket number.',
    inputSchema: {
      ...identity, summary: freeText.describe('The problem and what was tried, in two or three sentences.'),
    },
    annotations: WRITES,
  }, async ({ summary, ...order }, { _meta }) => answer(
    await desk.createTicket({ ...order, summary, sessionId, idempotencyKey: requestKey(_meta) }),
    { simulated: true },
  ));
}

export function createMcpServer(context: ToolContext): McpServer {
  const server = new McpServer({ name: 'kestrel-support', version: '0.1.0' });
  registerReadingTools(server, context);
  registerWritingTools(server, context);
  return server;
}
