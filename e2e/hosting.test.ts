// The site as Netlify serves it: the built files, with the security headers the build writes for them.

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BACKEND } from './addresses.ts';
import { answerWallet, installWallet } from './playedWallet.ts';
import { scriptModel } from './scriptedModel.ts';

type Watched = Window & { blocked: string[] };
const watchBlocked = (page: Page) => page.addInitScript(() => {
  const blocked: string[] = [];
  Object.assign(window, { blocked });
  document.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
    blocked.push(`${effectiveDirective} ${blockedURI}`);
  });
});
const blocked = (page: Page) => page.evaluate(() => (window as unknown as Watched).blocked);

test('the page may reach only the services it uses, and no site may frame it', async ({ request }) => {
  const headers = (await request.get('/products/kestrel-one')).headers();
  const policy = headers['content-security-policy']!;
  expect(policy).toContain(`connect-src 'self' ${BACKEND} https://openrouter.ai https://plan.tensorpass.app`);
  expect(policy).toContain('script-src \'self\';');
  expect(policy).toContain('frame-ancestors \'none\'');
  expect(headers['x-content-type-options']).toBe('nosniff');
});

test('the security policy blocks nothing a visit needs', async ({ page }) => {
  await watchBlocked(page);
  await scriptModel(page, [
    { tool: 'lookup_order', args: { orderNumber: 'KA-1001', email: 'maya.chen@example.com' } }, 'Try another cable.',
  ]);
  for (const path of ['/products', '/guides/charging', '/developer', '/']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Loading the')).toHaveCount(0);
    expect(await blocked(page)).toEqual([]);
  }
  await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
  await page.getByRole('button', { name: 'It will not charge' }).click();
  await expect(page.getByText('Try another cable.')).toBeVisible();
  expect(await blocked(page)).toEqual([]);
});

test('the security policy blocks nothing while an AI is chosen', async ({ page }) => {
  await watchBlocked(page);
  await installWallet(page, 'Try another cable.');
  await page.goto('/');
  await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
  await page.getByRole('button', { name: 'It will not charge' }).click();
  await page.getByRole('dialog', { name: /Choose the AI/ }).getByRole('button', { name: /Claude/ }).click();
  await answerWallet(page, true);
  await expect(page.getByText('Try another cable.')).toBeVisible();
  expect(await blocked(page)).toEqual([]);
});

test('each photo is downloaded near the size it is shown', async ({ page }) => {
  const sizesOn = async (path: string) => {
    await page.goto(path);
    await expect(page.locator('main img').first()).toBeVisible();
    await expect.poll(() => page.locator('main img').first()
      .evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const files = await page.locator('main img').evaluateAll((images) => (
      images.map((image) => (image as HTMLImageElement).currentSrc.match(/(-\d+)?\.webp$/)?.[0])
    ));
    return [...new Set(files.filter(Boolean))];
  };
  // The large photo at the top, then the sample customers' small ones.
  expect(await sizesOn('/')).toEqual(['-400.webp', '-160.webp']);
  expect(await sizesOn('/products')).toEqual(['-400.webp']);
  expect(await sizesOn('/products/kestrel-one')).toEqual(['.webp']);
});
