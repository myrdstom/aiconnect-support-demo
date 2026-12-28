// Stands in for the AI Wallet extension. The real one opens a window of its own to ask the visitor; here the test
// answers in its place, through `answerWallet`.

import type { Page } from '@playwright/test';

interface PlayedWallet {
  answer?: (approved: boolean) => void;
  asked: unknown[];
}
type WalletPage = Window & typeof globalThis & { aiwallet: object; playedWallet: PlayedWallet };

/** Puts a wallet in the page that has not approved the site yet, and answers every question with `reply`. */
export async function installWallet(page: Page, reply: string): Promise<void> {
  await page.addInitScript((text) => {
    const link = { connected: true, providerName: 'Claude', model: 'test' };
    const played: PlayedWallet = { asked: [] };
    type OnEvent = (event: { kind: 'text'; delta: string }) => void;
    const requests: Record<string, (params: unknown, onEvent: OnEvent) => unknown> = {
      status: () => ({ connected: false }),
      connect: (params) => new Promise((resolve, reject) => {
        played.asked.push(params);
        played.answer = (approved) => approved
          ? resolve(link)
          : reject(Object.assign(new Error('declined'), { reason: 'declined' }));
      }),
      disconnect: () => undefined,
      chat: (_params, onEvent) => {
        onEvent({ kind: 'text', delta: text });
        return { message: { role: 'assistant', content: text }, finishReason: 'stop', model: 'test' };
      },
    };
    Object.assign(window as WalletPage, {
      playedWallet: played,
      aiwallet: {
        isAIWallet: true, host: 'extension', opensOnAccount: true, onLink: () => () => {},
        request: async (method: string, params: unknown, onEvent: OnEvent) => requests[method]?.(params, onEvent),
      },
    });
  }, reply);
}

/** Answers the wallet's question about this site, as the visitor does in its window. */
export const answerWallet = (page: Page, approved: boolean) => (
  page.evaluate((yes) => (window as WalletPage).playedWallet.answer!(yes), approved)
);

/** How many times the site asked the wallet to connect. */
export const walletRequests = (page: Page) => (
  page.evaluate(() => (window as WalletPage).playedWallet.asked.length)
);
