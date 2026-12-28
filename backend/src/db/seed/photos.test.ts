import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PRODUCTS } from './products.ts';

const PHOTOS = new URL('../../../../frontend/public/products/', import.meta.url);
const MAX_BYTES = 80_000;

test.each(PRODUCTS.map(({ id }) => id))('%s has a small photo with its source and licence', (id) => {
  const photo = new URL(`${id}.webp`, PHOTOS);
  expect(existsSync(photo)).toBe(true);
  expect(statSync(photo).size).toBeLessThan(MAX_BYTES);
  const credits = readFileSync(new URL('credits.txt', PHOTOS), 'utf8').split('\n\n');
  const credit = credits.find((entry) => entry.startsWith(`${id}.webp\n`));
  expect(credit).toMatch(/\nBy: .+\nSource: https:\/\/.+\nLicence: .+/);
});
