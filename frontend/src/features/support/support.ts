// What the pages share with the assistant: a way to get help with an item, and what it did so far.

import { createContext, useContext } from 'react';
import type { ToolCallRecord } from '../developer/recordCall.ts';

export interface HelpItem {
  id: string;
  name: string;
  // The order the item belongs to, when the visitor came from one.
  order?: { number: string; email: string };
}

export interface Support {
  getHelp: (item: HelpItem) => void;
  // Grows with each case the assistant may have created.
  casesVersion: number;
  // The assistant's tool calls since the page was loaded, oldest first.
  calls: ToolCallRecord[];
}

export const SupportContext = createContext<Support>({ getHelp: () => {}, casesVersion: 0, calls: [] });
export const useSupport = () => useContext(SupportContext);
