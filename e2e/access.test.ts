// The site on a phone, by keyboard alone, and under an automated accessibility check.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { scriptModel } from './scriptedModel.ts';

const PAGES = ['/', '/products', '/products/kestrel-one', '/guides', '/guides/charging', '/developer', '/nowhere'];
// AI Connect's panel breaks these two, as docs/AI_CONNECT_FINDINGS.md explains.
const CHAT_HEADER_RULES = ['landmark-no-duplicate-banner', 'landmark-unique'];
const TICKET = {
  tool: 'create_ticket', args: { orderNumber: 'KA-1001', email: 'maya.chen@example.com', summary: 'Please call me' },
};

const SCREENS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

for (const [name, viewport] of Object.entries(SCREENS)) {
  test(`no page has an accessibility problem or scrolls sideways on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText('Loading the')).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => `${path} ${id}: ${nodes[0]?.html}`)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
}

test('the chat and its approval card have no accessibility problem', async ({ page }) => {
  await scriptModel(page, [TICKET]);
  // The card fades in otherwise, and half faded text has too little contrast.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
  await expect(page.getByRole('button', { name: 'It will not charge' })).toBeVisible();
  const step = await new AxeBuilder({ page }).analyze();
  expect(step.violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
  await page.getByRole('button', { name: 'It will not charge' }).click();
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeEnabled();
  const { violations } = await new AxeBuilder({ page }).disableRules(CHAT_HEADER_RULES).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
});

test('a phone visitor can open a ticket with the keyboard alone', async ({ page }) => {
  await scriptModel(page, [TICKET, 'We will call you.']);
  await page.setViewportSize(SCREENS.phone);
  await page.goto('/');
  const tabTo = async (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    await expect(target).toBeEnabled();
    for (let presses = 0; presses < 40; presses += 1) {
      if (await target.evaluate((element) => element === document.activeElement)) {
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw new Error(`"${name}" cannot be reached with Tab`);
  };
  await tabTo('Get help with Kestrel One');
  await page.keyboard.press('Enter');
  await tabTo('It will not charge');
  await page.keyboard.press('Enter');
  await tabTo('Approve');
  await page.keyboard.press('Enter');
  await expect(page.getByText('We will call you.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('main .case')).toContainText([/TKT-/]);
});

for (const width of [1440, 1280, 1024, 768]) {
  test(`at ${width} pixels wide, opening the assistant covers nothing on the page`, async ({ page }) => {
    await scriptModel(page, ['Try another cable.']);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const covered = async (panel: string) => {
      // The page and the panel take about a quarter of a second to settle.
      await page.waitForTimeout(500);
      const edge = (await page.getByRole('dialog', { name: panel }).boundingBox())!.x;
      return page.locator('header a, main .card, main .button, footer a').evaluateAll((items, left) => (
        items.filter((item) => item.getBoundingClientRect().right > left).map((item) => item.textContent)
      ), edge);
    };
    await page.getByRole('button', { name: 'Get help with Kestrel One' }).click();
    expect(await covered('What is wrong with it?')).toEqual([]);
    await page.getByRole('button', { name: 'It will not charge' }).click();
    await expect(page.getByText('Try another cable.')).toBeVisible();
    expect(await covered('Support assistant')).toEqual([]);
    // From one to the other, the panel stays where it is.
    const edge = page.viewportSize()!.width - (await page.getByRole('dialog').boundingBox())!.width;
    await page.getByRole('button', { name: 'Get help with Kestrel Mini' }).click();
    expect((await page.getByRole('dialog', { name: 'What is wrong with it?' }).boundingBox())!.x).toBe(edge);
    await page.getByRole('button', { name: 'It will not charge' }).click();
    expect((await page.getByRole('dialog', { name: 'Support assistant' }).boundingBox())!.x).toBe(edge);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('.page')).toHaveCSS('padding-right', '0px');
  });
}
