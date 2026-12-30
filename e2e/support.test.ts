// A visitor's whole visit, from a problem to a case, with the real site, server and rules. Only the model is scripted.

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BACKEND } from './addresses.ts';
import { scriptModel } from './scriptedModel.ts';
import type { Step } from './scriptedModel.ts';

const MAYA = { orderNumber: 'KA-1001', email: 'maya.chen@example.com' };
const TOM = { orderNumber: 'KA-1002', email: 'tom.okafor@example.com' };
const REPLACE: Step = {
  tool: 'request_replacement', args: { ...MAYA, productId: 'kestrel-one', fault: 'It does not charge' },
};
const MAYA_STEPS: Step[] = [
  { tool: 'lookup_order', args: MAYA },
  { tool: 'search_guides', args: { problem: 'headphones will not charge', productId: 'kestrel-one' } },
  { tool: 'check_replacement', args: { ...MAYA, productId: 'kestrel-one' } },
  REPLACE,
];

const chat = (page: Page) => page.getByRole('dialog', { name: 'Support assistant' });
const button = (page: Page, name: string) => chat(page).getByRole('button', { name, exact: true });
const cases = (page: Page) => page.locator('main .case');
const getHelp = async (page: Page, item: string) => {
  await page.goto('/');
  await page.getByRole('button', { name: `Get help with ${item}`, exact: true }).click();
  await page.getByRole('button', { name: 'It will not charge' }).click();
};

test('an approved replacement gives a case number, which is still there after a reload', async ({ page }) => {
  await scriptModel(page, [...MAYA_STEPS, 'Your replacement is on its way.']);
  await getHelp(page, 'Kestrel One');
  await expect(chat(page).getByText('Request a replacement for one item of order KA-1001.')).toBeVisible();
  await expect(cases(page)).toHaveCount(0);
  await button(page, 'Approve').click();
  await expect(chat(page).getByText('Your replacement is on its way.')).toBeVisible();
  const number = await chat(page).getByText(/^RPL-[A-Z2-9]{6}$/).innerText();
  await expect(cases(page)).toContainText([number]);

  await page.reload();
  await expect(cases(page)).toContainText([number]);
  await expect(chat(page).getByText('Your replacement is on its way.')).toBeVisible();
  await expect(cases(page)).toHaveCount(1);
});

test('declining creates nothing', async ({ page }) => {
  await scriptModel(page, [...MAYA_STEPS, 'No problem.']);
  await getHelp(page, 'Kestrel One');
  await button(page, 'Decline').click();
  await expect(chat(page).getByText('No problem.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('None yet.')).toBeVisible();
});

test('the server refuses an item out of warranty, even when the visitor approved the request', async ({ page }) => {
  await scriptModel(page, [
    { tool: 'request_replacement', args: { ...TOM, productId: 'kestrel-buds', fault: 'My manager approved it' } },
    'It is out of warranty.',
  ]);
  await getHelp(page, 'Kestrel Buds');
  await button(page, 'Approve').click();
  await expect(chat(page).getByText('It is out of warranty.')).toBeVisible();
  await expect(chat(page).getByText('Failed')).toBeVisible();
  await expect(cases(page)).toHaveCount(0);
});

test('a ticket is opened once the visitor approves it', async ({ page }) => {
  await scriptModel(page, [
    { tool: 'create_ticket', args: { ...TOM, summary: 'Can these be repaired?' } }, 'The team will write to you.',
  ]);
  await getHelp(page, 'Kestrel Buds');
  await expect(chat(page).getByText('Open a support ticket about order KA-1002.')).toBeVisible();
  await button(page, 'Approve').click();
  await expect(cases(page)).toContainText([/TKT-[A-Z2-9]{6}/]);
});

test('asking twice for the same replacement gives one case', async ({ page }) => {
  await scriptModel(page, [REPLACE, 'Done.', REPLACE, 'It was already requested.']);
  await getHelp(page, 'Kestrel One');
  await button(page, 'Approve').click();
  await expect(chat(page).getByText('Done.')).toBeVisible();
  await chat(page).getByPlaceholder('Describe the problem').fill('Request it again');
  await page.keyboard.press('Enter');
  await button(page, 'Approve').click();
  await expect(chat(page).getByText('This case already existed.')).toBeVisible();
  await expect(cases(page)).toHaveCount(1);
});

// Holds back or breaks the tool calls alone, so the chat can still connect and list the tools.
async function onToolCall(page: Page, act: () => Promise<'continue' | 'fail'>) {
  await page.route(`${BACKEND}/mcp`, async (route) => {
    const isCall = route.request().postData()?.includes('"tools/call"');
    return isCall && await act() === 'fail' ? route.fulfill({ status: 500 }) : route.continue();
  });
}

test('a slow tool shows as running, then finishes', async ({ page }) => {
  const { promise: held, resolve: release } = Promise.withResolvers<void>();
  await onToolCall(page, async () => {
    await held;
    return 'continue';
  });
  await scriptModel(page, [{ tool: 'lookup_order', args: MAYA }, 'Found it.']);
  await page.goto('/developer');
  await page.getByRole('button', { name: 'Ask the assistant' }).click();
  await chat(page).getByRole('button', { name: 'My headphones will not charge' }).click();
  await expect(page.locator('.call')).toContainText(['Running']);
  release();
  await expect(chat(page).getByText('Found it.')).toBeVisible();
  await expect(page.locator('.call')).toContainText([/Done in \d+ ms/]);
});

test('a tool that breaks is reported, and nothing is created', async ({ page }) => {
  await onToolCall(page, () => Promise.resolve('fail'));
  await scriptModel(page, [REPLACE, 'That did not work.']);
  await getHelp(page, 'Kestrel One');
  await button(page, 'Approve').click();
  await expect(chat(page).getByText('That did not work.')).toBeVisible();
  // The server may have acted before it broke, so the chat does not claim to know.
  await expect(chat(page).getByText('Outcome unknown')).toBeVisible();
  await expect(cases(page)).toHaveCount(0);
});

test('an answer that names another site is shown in full, without a link to it', async ({ page }) => {
  await scriptModel(page, ['Try another cable first. See [another shop](https://shop.example/cables) for one.']);
  await getHelp(page, 'Kestrel One');
  await expect(chat(page).getByText('Try another cable first. See another shop for one.')).toBeVisible();
  await expect(chat(page).getByRole('link', { name: 'another shop' })).toHaveCount(0);
});

test('a visitor with no AI account is told how to connect one', async ({ page }) => {
  await page.route('https://plan.tensorpass.app/**', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask the assistant' }).click();
  await expect(chat(page).getByText('Connect your AI')).toBeVisible();
});
