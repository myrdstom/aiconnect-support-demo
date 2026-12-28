// What the pages share with the assistant: a way to ask it something, and a count that grows with each new case.

import { createContext, useContext } from 'react';
import type { ToolCallRecord } from './devtools/recordCall.ts';

export interface Support {
  ask: (question: string) => void;
  casesVersion: number;
  // The assistant's tool calls since the page was loaded, oldest first.
  calls: ToolCallRecord[];
}

export const SupportContext = createContext<Support>({ ask: () => {}, casesVersion: 0, calls: [] });
export const useSupport = () => useContext(SupportContext);
