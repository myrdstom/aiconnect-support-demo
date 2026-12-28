import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { MAYA, PRODUCT, fakeBackend } from './testBackend.ts';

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
  ask.mockClear();
});

const BUDS = { ...PRODUCT, id: 'kestrel-buds', name: 'Kestrel Buds', category: 'earbuds' };
const HOME = { '/api/sample-customers': { customers: [MAYA] }, '/api/cases': { cases: [] } };
const open = (path: string, answers: Record<string, unknown>) => {
  const fetcher = fakeBackend(answers);
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return fetcher;
};
const names = () => screen.queryAllByRole('listitem').map((item) => item.querySelector('strong')?.textContent);

test('get help asks the assistant about that item, with the order it needs', async () => {
  const fetcher = open('/', HOME);
  await userEvent.click(await screen.findByRole('button', { name: 'Get help with Kestrel One' }));
  expect(ask).toHaveBeenCalledWith(
    'I need help with my Kestrel One. My order number is KA-1001 and my email is maya.chen@example.com.');
  expect(new Headers(fetcher.mock.calls[0]![1]?.headers).get('X-Demo-Session')).toMatch(/^[0-9a-f-]{36}$/);
});

test('the visitor\'s cases are listed', async () => {
  open('/', { ...HOME, '/api/cases': { cases: [{ number: 'RPL-ABC234', kind: 'replacement', orderNumber: 'KA-1001',
    productName: 'Kestrel One', summary: 'It does not charge', createdAt: '2026-12-28T10:00:00Z' }] } });
  expect(await screen.findByText('RPL-ABC234')).toBeDefined();
});

test('a page says it is loading, and then that the backend did not answer', async () => {
  open('/products', {});
  expect(screen.getByRole('status').textContent).toContain('Loading');
  expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded');
});

test('products can be narrowed by category and by search', async () => {
  open('/products', { '/api/products': { products: [PRODUCT, BUDS] } });
  await screen.findByText('Kestrel Buds');
  await userEvent.click(screen.getByRole('button', { name: 'Earbuds' }));
  expect(names()).toEqual(['Kestrel Buds']);
  await userEvent.type(screen.getByRole('searchbox'), 'zzz');
  expect(names()).toEqual([]);
  expect(screen.getByText('No product matches. Try another word or category.')).toBeDefined();
});

test('a product page shows its photo, warranty and guides, and asks about it', async () => {
  open('/products/kestrel-one', { '/api/products/kestrel-one': {
    product: PRODUCT, guides: [{ slug: 'charging', title: 'Fix charging problems', summary: 'What to try.' }],
  } });
  expect(await screen.findByRole('heading', { level: 1, name: 'Kestrel One' })).toBeDefined();
  expect(screen.getByRole('img', { name: 'Kestrel One' }).getAttribute('src')).toBe('/products/kestrel-one.webp');
  expect(screen.getByText('2 years')).toBeDefined();
  expect(screen.getByRole('link', { name: 'Fix charging problems' }).getAttribute('href')).toBe('/guides/charging');
  await userEvent.click(screen.getByRole('button', { name: 'Get help with Kestrel One' }));
  expect(ask).toHaveBeenCalledWith('I need help with my Kestrel One.');
});

test('a guide shows its steps as a list', async () => {
  open('/guides/charging', { '/api/guides/charging': { guide: {
    title: 'Fix charging problems', summary: 'What to try.',
    sections: [{ anchor: 'a', heading: 'No light', body: '1. Try a cable.\n2. Wait.\n\nStill\ndark?' }],
  } } });
  expect(await screen.findByRole('heading', { level: 1, name: 'Fix charging problems' })).toBeDefined();
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Try a cable.', 'Wait.']);
  expect(screen.getByText('Still dark?')).toBeDefined();
});

test.each(['/nowhere', '/products/none', '/guides/none'])('%s says the page does not exist', async (path) => {
  open(path, {});
  expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeDefined();
});
