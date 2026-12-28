// What the pages share with the assistant: a way to ask it something, and a count that grows with each new case.

import { createContext, useContext } from 'react';

export interface Support {
  ask: (question: string) => void;
  casesVersion: number;
}

export const SupportContext = createContext<Support>({ ask: () => {}, casesVersion: 0 });
export const useSupport = () => useContext(SupportContext);
