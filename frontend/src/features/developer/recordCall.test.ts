import { expect, test, vi } from 'vitest';
import { recordCall } from './recordCall.ts';

test('a call is reported when it starts and again with its result and duration', async () => {
  const report = vi.fn();
  const times = [100, 142];
  const result = await recordCall({ name: 'lookup_order', input: { orderNumber: 'KA-1001' } },
    () => Promise.resolve('{"number":"KA-1001"}'), report, () => times.shift()!);
  expect(result).toBe('{"number":"KA-1001"}');
  const [[started], [ended]] = report.mock.calls as [[{ id: string }], [{ id: string }]];
  expect(started).toMatchObject({ name: 'lookup_order', input: { orderNumber: 'KA-1001' }, status: 'running' });
  expect(ended).toMatchObject({ id: started.id, status: 'done', output: '{"number":"KA-1001"}', milliseconds: 42 });
});

test('a tool error and a call that throws are both reported as failed', async () => {
  const report = vi.fn();
  await recordCall({ name: 'a', input: {} }, () => Promise.resolve('Tool error: No order matches.'), report);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed' }));
  await expect(recordCall({ name: 'b', input: {} }, () => Promise.reject(new Error('Offline')), report))
    .rejects.toThrow('Offline');
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', output: 'Offline' }));
});
