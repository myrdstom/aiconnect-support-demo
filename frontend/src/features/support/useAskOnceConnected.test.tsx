import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAskOnceConnected } from './useAskOnceConnected.ts';

const connection = vi.hoisted(() => ({
  state: {} as object, isPickerOpen: false, openPicker: vi.fn(), closePicker: vi.fn(),
}));
vi.mock('@tensorpass/aiconnect-react', () => ({ useAiConnect: () => ({ ...connection }) }));

const CONNECTED = { status: 'connected', providerName: 'Claude' };
const send = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  connection.isPickerOpen = false;
  connection.openPicker.mockImplementation(() => {
    connection.isPickerOpen = true;
  });
});
afterEach(cleanup);

test('with an AI connected the question goes out at once', () => {
  connection.state = CONNECTED;
  const { result } = renderHook(() => useAskOnceConnected(send));
  result.current('Help');
  expect(send).toHaveBeenCalledExactlyOnceWith('Help');
  expect(connection.openPicker).not.toHaveBeenCalled();
});

test('with free answers left the question goes out at once, with no account to choose', () => {
  connection.state = { status: 'noWallet', free: { session: { model: 'free' }, left: 3 } };
  const { result } = renderHook(() => useAskOnceConnected(send));
  result.current('Help');
  expect(send).toHaveBeenCalledExactlyOnceWith('Help');
  expect(connection.openPicker).not.toHaveBeenCalled();
});

test('with no free answers left the visitor chooses an AI', () => {
  connection.state = { status: 'noWallet', free: { left: 0, ended: 'free_used' } };
  const { result } = renderHook(() => useAskOnceConnected(send));
  result.current('Help');
  expect(send).not.toHaveBeenCalled();
  expect(connection.openPicker).toHaveBeenCalledOnce();
});

test('without one the visitor chooses an AI first, and the question goes out once when it connects', () => {
  connection.state = { status: 'disconnected' };
  const { result, rerender } = renderHook(() => useAskOnceConnected(send));
  result.current('Help');
  rerender();
  connection.state = { status: 'connecting' };
  rerender();
  expect(send).not.toHaveBeenCalled();
  connection.state = CONNECTED;
  rerender();
  connection.isPickerOpen = false;
  rerender();
  expect(send).toHaveBeenCalledExactlyOnceWith('Help');
});

test('closing the choice drops the question, so a later connection does not send it', () => {
  connection.state = { status: 'noWallet' };
  const { result, rerender } = renderHook(() => useAskOnceConnected(send));
  result.current('Help');
  rerender();
  connection.isPickerOpen = false;
  rerender();
  connection.state = CONNECTED;
  rerender();
  expect(send).not.toHaveBeenCalled();
});
