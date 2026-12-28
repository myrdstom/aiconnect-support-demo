import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { SignOut } from './SignOut.tsx';

const connection = vi.hoisted(() => ({ state: {} as object, client: { disconnect: vi.fn() } }));
vi.mock('@tensorpass/aiconnect-react', () => ({ useAiConnect: () => connection }));

afterEach(() => {
  cleanup();
  connection.client.disconnect.mockReset();
});

test('there is nothing to sign out of before the visitor connects an account', () => {
  connection.state = { status: 'noWallet' };
  render(<SignOut />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('');
});

test('signing out disconnects the account, says so and keeps the keyboard\'s place', async () => {
  connection.state = { status: 'connected', providerName: 'Claude' };
  connection.client.disconnect.mockImplementation(async () => {
    connection.state = { status: 'disconnected' };
  });
  render(<SignOut />);
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(connection.client.disconnect).toHaveBeenCalledOnce();
  const status = await screen.findByText('Signed out');
  expect(screen.queryByRole('button')).toBeNull();
  expect(document.activeElement).toBe(status);
});

test('a sign out that fails says so and can be tried again', async () => {
  connection.state = { status: 'connected', providerName: 'Claude' };
  connection.client.disconnect.mockRejectedValue(new Error('no answer'));
  render(<SignOut />);
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Could not sign out. Try again.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeDefined();
});
