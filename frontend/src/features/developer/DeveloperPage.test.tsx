import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeBackend } from '../../services/testBackend.ts';
import { SupportContext } from '../support/support.ts';
import { DeveloperPage } from './DeveloperPage.tsx';
import type { ToolCallRecord } from './recordCall.ts';

const connection = vi.hoisted(() => ({
  state: { status: 'connected', providerName: 'Claude', model: 'opus' } as object,
}));
vi.mock('@tensorpass/aiconnect-react', () => ({ useAiConnect: () => connection }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CASE = { number: 'RPL-ABC234', kind: 'replacement', orderNumber: 'KA-1001', productName: 'Kestrel One',
  summary: 'It does not charge' };
const show = (calls: ToolCallRecord[] = [], casesVersion = 0) => (
  <MemoryRouter>
    <SupportContext value={{ getHelp: () => {}, casesVersion, calls }}><DeveloperPage /></SupportContext>
  </MemoryRouter>
);

test('each call shows its status, input, result and duration, and the page names the model', () => {
  render(show([
    { id: '1', name: 'lookup_order', input: { orderNumber: 'KA-1001' }, status: 'done', output: '{"a":1}',
      milliseconds: 42 },
    { id: '2', name: 'check_replacement', input: {}, status: 'failed', output: 'Tool error: No order matches.',
      milliseconds: 9 },
  ]));
  expect(screen.getByText('Claude, opus')).toBeDefined();
  expect(screen.getByText('Done in 42 ms')).toBeDefined();
  expect(screen.getByText('Failed after 9 ms')).toBeDefined();
  expect(screen.getByText('Tool error: No order matches.')).toBeDefined();
});

test('without calls the page says how to get some', () => {
  render(show());
  expect(screen.getByText(/No tool calls yet/)).toBeDefined();
});

test('the data shows the orders by page, and a new case without a reload', async () => {
  const answers: Record<string, unknown> = {
    '/api/cases': { cases: [] },
    '/api/orders': { page: 1, pages: 9, total: 206, orders: [
      { number: 'KA-1001', customerName: 'Maya Chen', purchasedOn: '2026-08-30', products: ['Kestrel One'] },
    ] },
  };
  const fetcher = fakeBackend(answers);
  const { rerender } = render(show());
  expect(await screen.findByText('Maya Chen')).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(fetcher.mock.calls.map(([url]) => String(url))).toContainEqual(expect.stringContaining('/api/orders?page=2'));
  answers['/api/cases'] = { cases: [CASE] };
  rerender(show([], 1));
  expect(await screen.findByText('RPL-ABC234')).toBeDefined();
});
