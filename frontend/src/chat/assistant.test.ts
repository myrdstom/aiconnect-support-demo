import { expect, test } from 'vitest';
import { APPROVAL, TOOL_LABELS } from './assistant.ts';

test('both tools that change data always ask first', () => {
  expect(APPROVAL).toEqual({ mode: 'ask', rules: [
    { tool: 'request_replacement', effect: 'ask' }, { tool: 'create_ticket', effect: 'ask' },
  ] });
});

test('every tool has a plain name', () => {
  expect(Object.keys(TOOL_LABELS)).toHaveLength(5);
});
