// The chat with AI Connect's own code. Only the wallet extension and the backend are played.

import { createRef } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PRODUCT, fakeBackend } from '../../../services/testBackend.ts';
import { CONNECT_MESSAGES } from '../connectMessages.ts';
import { SupportChat } from './SupportChat.tsx';

const REPLACE = {
  id: 'call-1', name: 'request_replacement',
  arguments: { orderNumber: 'KA-1001', email: 'maya.chen@example.com', productId: 'kestrel-one', fault: 'No charge' },
};
const CASE = JSON.stringify({ number: 'RPL-ABC234', kind: 'replacement', orderNumber: 'KA-1001', repeated: false });
const says = (content: string, toolCalls?: typeof REPLACE[]) => ({
  message: { role: 'assistant', content, toolCalls }, finishReason: toolCalls ? 'toolCalls' : 'stop', model: 'test',
});

const model = vi.fn();
const listTools = vi.spyOn(McpToolSource.prototype, 'listTools');
const callTool = vi.spyOn(McpToolSource.prototype, 'callTool');
const events = { onCaseChange: vi.fn(), onCall: vi.fn() };

beforeEach(() => {
  fakeBackend({ '/api/products': { products: [PRODUCT] } });
  listTools.mockResolvedValue([{ name: REPLACE.name, description: 'Replace', inputSchema: { type: 'object' } }]);
  callTool.mockResolvedValue(CASE);
  // What jsdom leaves out and the chat uses.
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollBy ??= () => {};
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('aiwallet', {
    isAIWallet: true, host: 'extension', onLink: () => () => {},
    request: async (method: string, params: unknown, onEvent: (event: object) => void) => {
      if (method !== 'chat') {
        return { connected: true, providerName: 'Claude', model: 'test' };
      }
      const answer = await model(params);
      onEvent({ kind: 'text', delta: answer.message.content });
      return answer;
    },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  model.mockReset();
  localStorage.clear();
  sessionStorage.clear();
});

async function ask(question: string) {
  const chat = createRef<AiModuleHandle>();
  const client = new AiConnect({ siteKey: 'tpk_unitTestsOfTheDemo0000' });
  render(
    <AiConnectProvider client={client} locale="en" messages={CONNECT_MESSAGES}>
      <SupportChat ref={chat} events={events} open inPlace={false} onOpenChange={() => {}} />
    </AiConnectProvider>,
  );
  await waitFor(() => expect(client.state.status).toBe('connected'));
  act(() => {
    void chat.current!.ask(question);
  });
}

// The card's buttons wait a moment, so a click meant for something else approves nothing.
async function answerCard(name: 'Approve' | 'Decline') {
  const button = await screen.findByRole<HTMLButtonElement>('button', { name });
  await waitFor(() => expect(button.disabled).toBe(false), { timeout: 3000 });
  await userEvent.click(button);
}

test('the question goes to the wallet with our instructions and tools', async () => {
  model.mockResolvedValue(says('Try another cable.'));
  await ask('It will not charge');
  expect(await screen.findByText('Try another cable.')).toBeDefined();
  const { messages, tools } = model.mock.calls[0]![0];
  expect(messages[0].content).toContain('support assistant of Kestrel Audio');
  expect(messages.at(-1)).toEqual({ role: 'user', content: 'It will not charge' });
  expect(tools).toEqual([expect.objectContaining({ name: 'request_replacement' })]);
});

test('a replacement waits for the visitor, then shows its case', async () => {
  model.mockResolvedValueOnce(says('', [REPLACE])).mockResolvedValueOnce(says('It is on its way.'));
  await ask('Replace it');
  expect(await screen.findByText('Request a replacement for one item of order KA-1001.')).toBeDefined();
  expect(await screen.findByText('Kestrel One')).toBeDefined();
  expect(callTool).not.toHaveBeenCalled();
  await answerCard('Approve');
  expect(await screen.findByText('RPL-ABC234')).toBeDefined();
  expect(await screen.findByText('It is on its way.')).toBeDefined();
  expect(callTool.mock.calls[0]!.slice(0, 2)).toEqual(['request_replacement', REPLACE.arguments]);
  expect(events.onCaseChange).toHaveBeenCalledOnce();
});

test('a declined replacement never reaches the backend', async () => {
  model.mockResolvedValueOnce(says('', [REPLACE])).mockResolvedValueOnce(says('No problem.'));
  await ask('Replace it');
  await answerCard('Decline');
  expect(await screen.findByText('No problem.')).toBeDefined();
  expect(callTool).not.toHaveBeenCalled();
  expect(events.onCaseChange).not.toHaveBeenCalled();
});

test('a wallet that fails is explained in AI Connect\'s words', async () => {
  model.mockRejectedValue(Object.assign(new Error('locked'), { code: 'wallet_locked', status: 403 }));
  await ask('It will not charge');
  expect(await screen.findByText(/is locked\. Unlock it, then try again\./)).toBeDefined();
});
