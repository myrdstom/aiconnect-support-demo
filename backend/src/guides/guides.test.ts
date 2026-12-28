import { expect, test } from 'vitest';
import { parseGuide } from './guides.ts';

const SOURCE = `---
title: Fix charging
summary: When it will not charge.
products: kestrel-one, kestrel-lite
---

## Nothing happens, at all

1. Try another cable.

## Still broken?

Ask us.
`;

test('a guide is read into its details and its sections', () => {
  expect(parseGuide('charging', SOURCE)).toEqual({
    slug: 'charging',
    title: 'Fix charging',
    summary: 'When it will not charge.',
    productIds: ['kestrel-one', 'kestrel-lite'],
    sections: [
      { anchor: 'nothing-happens-at-all', heading: 'Nothing happens, at all', body: '1. Try another cable.' },
      { anchor: 'still-broken', heading: 'Still broken?', body: 'Ask us.' },
    ],
  });
});

test('a guide with a missing detail or no section is refused by name', () => {
  expect(() => parseGuide('bad', SOURCE.replace(/summary.*\n/, ''))).toThrow('Guide "bad" has no summary');
  expect(() => parseGuide('bad', SOURCE.split('## ')[0]!)).toThrow('Guide "bad" has no sections');
});
