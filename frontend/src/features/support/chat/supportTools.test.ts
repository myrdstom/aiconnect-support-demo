import { McpToolSource } from '@tensorpass/aiconnect';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SupportTools } from './supportTools.ts';

const callBackend = vi.spyOn(McpToolSource.prototype, 'callTool');
const events = { onCaseChange: vi.fn(), onCall: vi.fn() };

beforeEach(() => {
  callBackend.mockResolvedValue('{"number":"KA-1001"}');
});
afterEach(() => vi.clearAllMocks());

test('a call goes to the backend as it was made, and is reported', async () => {
  const input = { orderNumber: 'KA-1001' };
  const options = { callId: 'call-1' };
  expect(await new SupportTools(events).callTool('lookup_order', input, options)).toBe('{"number":"KA-1001"}');
  expect(callBackend).toHaveBeenCalledExactlyOnceWith('lookup_order', input, options);
  expect(events.onCall).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'lookup_order', status: 'done' }));
  expect(events.onCaseChange).not.toHaveBeenCalled();
});

test.each(['request_replacement', 'create_ticket'])('%s has the page load the cases again', async (name) => {
  await new SupportTools(events).callTool(name, {});
  expect(events.onCaseChange).toHaveBeenCalledOnce();
});

test('so does one that broke, since the server may have acted first', async () => {
  callBackend.mockRejectedValue(new Error('Offline'));
  await expect(new SupportTools(events).callTool('create_ticket', {})).rejects.toThrow('Offline');
  expect(events.onCaseChange).toHaveBeenCalledOnce();
  expect(events.onCall).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', output: 'Offline' }));
});
