// Stands in for TensorPass's gateway, so the whole chat runs with no AI account: the visitor is signed in already, and
// the model gives the answers a test wrote. It follows the gateway AI Connect plays in its own demo tests.

import type { Page, Route } from '@playwright/test';
import { SITE } from './addresses.ts';

const GATEWAY = 'https://plan.tensorpass.app';
const CORS = {
  'access-control-allow-origin': SITE,
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title, x-tensorpass-dev-id',
  'access-control-allow-methods': 'GET, POST',
};

export interface Call {
  tool: string;
  args: Record<string, unknown>;
}

// One answer of the model: a tool to call, or words that end its turn.
export type Step = Call | string;

const chunk = (delta: object, finish: string | null) => (
  `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finish }] })}\n\n`
);

function streamOf(step: Step, id: string): string {
  const answer = typeof step === 'string'
    ? chunk({ content: step }, 'stop')
    : chunk({ tool_calls: [{
        index: 0, id, type: 'function', function: { name: step.tool, arguments: JSON.stringify(step.args) },
      }] }, 'tool_calls');
  return `${answer}data: [DONE]\n\n`;
}

/** Signs the visitor in and answers their questions with `steps`, in order. */
export async function scriptModel(page: Page, steps: Step[]): Promise<void> {
  let next = 0;
  await page.context().route(`${GATEWAY}/**`, (route: Route) => {
    const { pathname } = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (pathname === '/v1/chat/completions') {
      const step = steps[next] ?? 'The script has no more answers.';
      next += 1;
      return route.fulfill({
        headers: { ...CORS, 'content-type': 'text/event-stream' }, body: streamOf(step, `call-${next}`),
      });
    }
    const active = pathname === '/_plan/web/subscription';
    return route.fulfill({ headers: CORS, json: active ? { status: 'active', plans: [] } : {} });
  });
  // Once per tab: a new sign in on each page load would make the chat forget the conversation, as it should.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('test-signed-in')) {
      return;
    }
    sessionStorage.setItem('test-signed-in', 'yes');
    localStorage.setItem('aiconnect:web-account', JSON.stringify({
      account: 'tensorpass', accessToken: 'test', refreshToken: 'test', expiresAt: Date.now() + 600_000,
    }));
  });
}
