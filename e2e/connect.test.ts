// Choosing an AI, from a problem to the chat, for a visitor who has not connected one yet.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerWallet, installWallet, walletRequests } from './playedWallet.ts';

const CHOOSE = 'Choose the AI that will help you';
const choice = (page: Page) => page.getByRole('dialog', { name: CHOOSE });
const step = (page: Page) => page.getByRole('dialog', { name: 'What is wrong with it?' });
const chat = (page: Page) => page.getByRole('dialog', { name: 'Support assistant' });
const problem = (page: Page) => page.getByRole('button', { name: 'It will not charge' });
const start = async (page: Page) => {
  await installWallet(page, 'Try another cable.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
  await problem(page).click();
  await expect(choice(page)).toBeVisible();
};

test('the AI is chosen over the page, and the chat starts once the wallet approves', async ({ page }) => {
  await start(page);
  // The wallet's window opens only for the AI the visitor picks.
  expect(await walletRequests(page)).toBe(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
  await choice(page).getByRole('button', { name: /Claude/ }).click();
  await expect(choice(page).getByText('You only need to do this once', { exact: false })).toBeVisible();
  await answerWallet(page, true);
  await expect(choice(page)).toHaveCount(0);
  await expect(step(page)).toHaveCount(0);
  await expect(chat(page).getByText('Try another cable.')).toBeVisible();
  await expect(chat(page).getByText(/It will not charge\. My order number is KA-1001/)).toHaveCount(1);
  expect(await walletRequests(page)).toBe(1);
  await expect(chat(page).getByRole('textbox')).toBeFocused();
});

test('a declined request says so and can be tried again', async ({ page }) => {
  await start(page);
  await choice(page).getByRole('button', { name: /Claude/ }).click();
  await answerWallet(page, false);
  await expect(choice(page).getByText('You declined this site')).toBeVisible();
  await choice(page).getByRole('button', { name: 'Connect again' }).click();
  await expect.poll(() => walletRequests(page)).toBe(2);
  await answerWallet(page, true);
  await expect(chat(page).getByText('Try another cable.')).toBeVisible();
});

test('closing the choice goes back to the problem, and sends nothing', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Escape');
  await expect(choice(page)).toHaveCount(0);
  await expect(step(page)).toBeVisible();
  await expect(chat(page)).toHaveCount(0);
  await expect(problem(page)).toBeFocused();
  await problem(page).click();
  await expect(choice(page)).toBeVisible();
});
