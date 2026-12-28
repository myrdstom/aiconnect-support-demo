import { expect, test } from 'vitest';
import { warrantyEndsOn } from './warranty.ts';

test('a warranty ends the given number of months after the purchase', () => {
  expect(warrantyEndsOn('2026-03-10', 24)).toBe('2028-03-10');
  expect(warrantyEndsOn('2026-11-15', 6)).toBe('2027-05-15');
});

test('a warranty that would end on a day its month lacks ends on the last day of that month', () => {
  expect(warrantyEndsOn('2026-08-31', 6)).toBe('2027-02-28');
  expect(warrantyEndsOn('2027-08-31', 6)).toBe('2028-02-29');
});
