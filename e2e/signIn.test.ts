import { expect, test } from '@playwright/test';
import { SITE } from './addresses.ts';

const CORS = {
  'access-control-allow-origin': SITE,
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title, x-tensorpass-dev-id',
};

test('signing in opens a tab, which closes by itself and leaves the chat connected', async ({ page }) => {
  await page.context().route('https://plan.tensorpass.app/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/signin') {
      const back = new URL(url.searchParams.get('redirect_uri')!);
      back.searchParams.set('state', url.searchParams.get('state')!);
      back.searchParams.set('code', 'test');
      // The visitor approves with a click, so the test can look at the page first.
      const link = `<a href="${back.href.replaceAll('&', '&amp;')}">Approve</a>`;
      return route.fulfill({ contentType: 'text/html', body: link });
    }
    const tokens = { access_token: 'a', token_type: 'Bearer', expires_in: 900, refresh_token: 'r', scope: 'chat' };
    const json = url.pathname === '/oauth/token' ? tokens : { status: 'active', plans: [] };
    return route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ headers: CORS, json });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask the assistant' }).click();
  const browser = await page.context().newCDPSession(page);
  const features: string[][] = [];
  browser.on('Page.windowOpen', ({ windowFeatures }) => features.push(windowFeatures));
  await browser.send('Page.enable');
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Continue with TensorPass/ }).click();
  const signIn = await opening;
  await signIn.getByRole('link', { name: 'Approve' }).waitFor();
  // The browser gives a tab its toolbar, and a small window none.
  expect(features).toEqual([expect.arrayContaining(['toolbar'])]);
  const closing = signIn.waitForEvent('close');
  await signIn.getByRole('link', { name: 'Approve' }).click();
  await closing;
  await expect(page.getByRole('dialog', { name: 'Support assistant' }).getByText('Continue with')).toHaveCount(0);
});
