// The site with a wallet extension in the browser: connecting, asking, acting, and what changes in the wallet.

import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SITE } from '../addresses.ts';
import { test } from './walletExtension.ts';
import type { WalletExtension } from './walletExtension.ts';

const MAYA = { orderNumber: 'KA-1001', email: 'maya.chen@example.com' };
const REPLACE = {
  tool: 'request_replacement', args: { ...MAYA, productId: 'kestrel-one', fault: 'It does not charge' },
};

const choice = (page: Page) => page.getByRole('dialog', { name: 'Choose the AI that will help you' });
const chat = (page: Page) => page.getByRole('dialog', { name: 'Support assistant' });
const signOut = (page: Page) => page.getByRole('button', { name: 'Sign out', exact: true });
const cases = (page: Page) => page.locator('main .case');
const askForHelp = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
  await page.getByRole('button', { name: 'It will not charge' }).click();
};
const write = async (page: Page, question: string) => {
  await chat(page).getByPlaceholder('Describe the problem').fill(question);
  await page.keyboard.press('Enter');
};
const pickClaude = (page: Page, wallet: WalletExtension) => (
  wallet.windowAfter(() => choice(page).getByRole('button', { name: /Claude/ }).click())
);

test.describe('connecting', () => {
  test('the wallet asks in its own window, and the question goes out once it is approved', async ({ page, wallet }) => {
    await wallet.script('Try another cable.');
    await askForHelp(page);
    const window = await pickClaude(page, wallet);
    await expect(window.getByRole('heading')).toHaveText(`Let ${SITE} use your AI?`);
    await expect(window.getByText('Account: claude')).toBeVisible();
    expect((await wallet.seen()).chats).toEqual([]);
    await window.getByRole('button', { name: 'Approve' }).click();
    await expect(chat(page).getByText('Try another cable.')).toBeVisible();
    await expect(choice(page)).toHaveCount(0);
    const { connects, chats } = await wallet.seen();
    expect(connects).toHaveLength(1);
    expect(chats).toHaveLength(1);
  });

  for (const [how, answer, message, retry] of [
    ['declining', (window: Page) => window.getByRole('button', { name: 'Decline' }).click(), 'You declined this site',
      'Connect again'],
    ['closing the window', (window: Page) => window.close(), 'window was closed', 'Open AI Wallet'],
  ] as const) {
    test(`${how} says so, sends nothing, and the visitor can try again`, async ({ page, wallet }) => {
      await wallet.script('Try another cable.');
      await askForHelp(page);
      await answer(await pickClaude(page, wallet));
      await expect(choice(page).getByText(message)).toBeVisible();
      expect(await wallet.seen()).toMatchObject({ approved: false, chats: [] });
      const window = await wallet.windowAfter(
        () => choice(page).getByRole('button', { name: retry }).click(),
      );
      await window.getByRole('button', { name: 'Approve' }).click();
      await expect(chat(page).getByText('Try another cable.')).toBeVisible();
    });
  }

  test('an approved site is not asked again after a reload or in another tab', async ({ page, context, wallet }) => {
    await wallet.approveSite();
    await wallet.script('First answer.', 'Second answer.');
    await askForHelp(page);
    await expect(chat(page).getByText('First answer.')).toBeVisible();
    await page.reload();
    await expect(signOut(page)).toBeVisible();
    const other = await context.newPage();
    await askForHelp(other);
    await expect(chat(other).getByText('Second answer.')).toBeVisible();
    expect((await wallet.seen()).connects).toEqual([]);
  });
});

test.describe('asking', () => {
  test.beforeEach(({ wallet }) => wallet.approveSite());

  test('the wallet gets the question, the instructions and every tool', async ({ page, wallet }) => {
    await wallet.script('Try another cable.');
    await askForHelp(page);
    await expect(chat(page).getByText('Try another cable.')).toBeVisible();
    const { messages, tools } = (await wallet.seen()).chats[0]!;
    expect(messages[0]).toMatchObject({
      role: 'system', content: expect.stringContaining('support assistant of Kestrel Audio'),
    });
    expect(JSON.stringify(messages.at(-1))).toContain('It will not charge. My order number is KA-1001');
    expect(tools!.map(({ name }) => name).sort()).toEqual([
      'check_replacement', 'create_ticket', 'lookup_order', 'request_replacement', 'search_guides',
    ]);
  });

  test('a replacement runs only once approved, and the model is told its number', async ({ page, wallet }) => {
    await wallet.script({ tool: 'lookup_order', args: MAYA }, REPLACE, 'It is on its way.');
    await askForHelp(page);
    const approve = chat(page).getByRole('button', { name: 'Approve', exact: true });
    await expect(approve).toBeEnabled();
    await expect(cases(page)).toHaveCount(0);
    await approve.click();
    await expect(chat(page).getByText('It is on its way.')).toBeVisible();
    const number = await cases(page).locator('.number').innerText();
    expect(number).toMatch(/^RPL-[A-Z2-9]{6}$/);
    const { chats } = await wallet.seen();
    expect(chats).toHaveLength(3);
    expect(chats[1]!.messages.at(-1)).toMatchObject({ role: 'tool', name: 'lookup_order' });
    expect(JSON.stringify(chats[2]!.messages.at(-1))).toContain(number);
  });

  test('declining the replacement creates nothing', async ({ page, wallet }) => {
    await wallet.script(REPLACE, 'No problem.');
    await askForHelp(page);
    await chat(page).getByRole('button', { name: 'Decline', exact: true }).click();
    await expect(chat(page).getByText('No problem.')).toBeVisible();
    await expect(cases(page)).toHaveCount(0);
  });

  test('stopping an answer stops it in the wallet, and the visitor can ask again', async ({ page, wallet }) => {
    await wallet.script({ hang: 'First, find' }, 'Try another cable.');
    await askForHelp(page);
    await expect(chat(page).getByText('First, find')).toBeVisible();
    await chat(page).getByRole('button', { name: /^Stop/ }).click();
    await expect.poll(async () => (await wallet.seen()).stopped).toBe(1);
    await write(page, 'Go on');
    await expect(chat(page).getByText('Try another cable.')).toBeVisible();
  });

  for (const [code, message] of [
    ['wallet_locked', 'is locked. Unlock it, then try again.'],
    ['account_limit', 'has reached its usage limit for now.'],
    ['site_daily_limit', 'This site has used the AI it may use today.'],
  ] as const) {
    test(`the visitor is told what to do when the wallet answers ${code}`, async ({ page, wallet }) => {
      await wallet.script({ fail: code }, 'Try another cable.');
      await askForHelp(page);
      await expect(chat(page).getByText(message)).toBeVisible();
      await write(page, 'Again please');
      await expect(chat(page).getByText('Try another cable.')).toBeVisible();
    });
  }
});

test.describe('changes in the wallet', () => {
  test.beforeEach(({ wallet }) => wallet.approveSite());

  test('another account answers the next question, in the same conversation', async ({ page, wallet }) => {
    await wallet.script('First answer.', 'Second answer.');
    await askForHelp(page);
    await expect(chat(page).getByText('First answer.')).toBeVisible();
    await wallet.switchAccount('ChatGPT');
    await write(page, 'And now?');
    await expect(chat(page).getByText('Second answer.')).toBeVisible();
    await expect(chat(page).getByText('First answer.')).toBeVisible();
    expect(JSON.stringify((await wallet.seen()).chats[1]!.messages)).toContain('First answer.');
  });

  test('a site removed in the wallet is disconnected at once, and must be approved again', async ({ page, wallet }) => {
    await wallet.script('Try another cable.');
    await page.goto('/');
    await expect(signOut(page)).toBeVisible();
    await wallet.removeSite();
    await expect(signOut(page)).toHaveCount(0);
    await askForHelp(page);
    await expect(choice(page)).toBeVisible();
    expect((await wallet.seen()).chats).toEqual([]);
  });

  test('signing out on the site removes it from the wallet, also after a reload', async ({ page, wallet }) => {
    await page.goto('/');
    await signOut(page).click();
    await expect(page.getByText('Signed out')).toBeVisible();
    expect((await wallet.seen()).approved).toBe(false);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get help with Kestrel One' })).toBeVisible();
    await expect(signOut(page)).toHaveCount(0);
  });
});
