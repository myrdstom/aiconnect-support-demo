import { expect, test } from 'vitest';
import { replacementDecision } from './replacement.ts';

const item = { purchasedOn: '2024-12-28', warrantyMonths: 24, replacedOn: null };

test('an item is covered on the day it is bought and on the last day of its warranty', () => {
  expect(replacementDecision(item, '2024-12-28')).toMatchObject({ eligible: true, warrantyEndsOn: '2026-12-28' });
  expect(replacementDecision(item, '2026-12-28')).toMatchObject({ eligible: true });
});

test('an item is not covered the day after its warranty ends', () => {
  expect(replacementDecision(item, '2026-12-29')).toEqual({
    eligible: false, code: 'warranty_ended', warrantyEndsOn: '2026-12-28',
    reason: 'The warranty ended on 2026-12-28.',
  });
});

test('an item that was replaced once is not replaced again, even inside its warranty', () => {
  expect(replacementDecision({ ...item, replacedOn: '2025-06-01' }, '2026-01-01')).toEqual({
    eligible: false, code: 'already_replaced', warrantyEndsOn: '2026-12-28',
    reason: 'This item was already replaced on 2025-06-01, and each item can be replaced once.',
  });
});
