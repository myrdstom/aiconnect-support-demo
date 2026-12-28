import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { MAYA, fakeBackend } from './testBackend.ts';

const ask = vi.hoisted(() => vi.fn());
vi.mock('./chat/SupportChat.tsx', async () => {
  const { useImperativeHandle } = await import('react');
  return {
    SupportChat: ({ ref }: { ref: React.Ref<unknown> }) => {
      useImperativeHandle(ref, () => ({ ask }));
      return <p>chat</p>;
    },
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

test('get help asks the assistant about that item, with the order it needs', async () => {
  const fetcher = fakeBackend({ '/api/sample-customers': { customers: [MAYA] }, '/api/cases': { cases: [] } });
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: 'Get help with Kestrel One' }));
  expect(ask).toHaveBeenCalledWith(
    'I need help with my Kestrel One. My order number is KA-1001 and my email is maya.chen@example.com.');
  expect(new Headers(fetcher.mock.calls[0]![1]?.headers).get('X-Demo-Session')).toMatch(/^[0-9a-f-]{36}$/);
});

test('the visitor\'s cases are listed', async () => {
  fakeBackend({
    '/api/sample-customers': { customers: [] },
    '/api/cases': { cases: [{ number: 'RPL-ABC234', kind: 'replacement', orderNumber: 'KA-1001',
      productName: 'Kestrel One', summary: 'It does not charge', createdAt: '2026-12-28T10:00:00Z' }] },
  });
  render(<App />);
  expect(await screen.findByText('RPL-ABC234')).toBeDefined();
});

test('a backend that does not answer is reported', async () => {
  fakeBackend({});
  render(<App />);
  expect((await screen.findAllByRole('alert'))[0]!.textContent).toContain('could not be loaded');
});

test('a guide link opens that guide, with its steps as a list', async () => {
  window.history.replaceState(null, '', '/guides/charging');
  fakeBackend({ '/api/guides/charging': { guide: {
    title: 'Fix charging problems', summary: 'What to try.',
    sections: [{ anchor: 'a', heading: 'No light', body: '1. Try a cable.\n2. Wait.\n\nStill\ndark?' }],
  } } });
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Fix charging problems' })).toBeDefined();
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Try a cable.', 'Wait.']);
  expect(screen.getByText('Still dark?')).toBeDefined();
});
