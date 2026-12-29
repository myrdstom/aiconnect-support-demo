import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PRODUCTS } from './products.ts';

const PHOTOS = new URL('../../../../frontend/public/photos/', import.meta.url);
const MAX_BYTES = 80_000;
// A list shows many photos at once, so it gets small ones.
const SMALL_MAX_BYTES = { 160: 8_000, 400: 36_000 };

test.each(PRODUCTS.map(({ id }) => id))('%s has a small photo with its source and licence', (id) => {
  const photo = new URL(`${id}.webp`, PHOTOS);
  expect(existsSync(photo)).toBe(true);
  expect(statSync(photo).size).toBeLessThan(MAX_BYTES);
  for (const [width, most] of Object.entries(SMALL_MAX_BYTES)) {
    expect(statSync(new URL(`${id}-${width}.webp`, PHOTOS)).size, `${width} pixels wide`).toBeLessThan(most);
  }
  const credits = readFileSync(new URL('credits.txt', PHOTOS), 'utf8').split('\n\n');
  const credit = credits.find((entry) => entry.startsWith(`${id}.webp\n`));
  expect(credit).toMatch(/\nBy: .+\nSource: https:\/\/.+\nLicence: .+/);
});
