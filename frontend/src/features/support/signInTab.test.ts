import { afterEach, expect, test, vi } from 'vitest';
import { openSignInAsTab } from './signInTab.ts';

afterEach(() => vi.unstubAllGlobals());

test('the sign in opens as a tab, and other windows keep the size they ask for', () => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  openSignInAsTab();
  window.open('https://plan.example/signin', 'aiconnect-sign-in', 'width=400');
  expect(open).toHaveBeenLastCalledWith('https://plan.example/signin', 'aiconnect-sign-in', undefined);
  window.open('https://other.example', 'help', 'width=400');
  expect(open).toHaveBeenLastCalledWith('https://other.example', 'help', 'width=400');
});
