// Runs a test in a browser with a wallet extension installed. The extension is a stand-in that follows AI Wallet's
// protocol: the real one is not open source, and needs a person with an AI account to approve each site.

import { test as base, chromium } from '@playwright/test';
import type { BrowserContext, Page, Worker } from '@playwright/test';
import type { ChatMessage, ToolDefinition, WalletFailureCode } from '@tensorpass/aiconnect';
import { SITE } from '../addresses.ts';
import type { Call } from '../scriptedModel.ts';

/** One answer of the model: words, a tool to call, a failure, or words it never finishes. */
export type WalletStep = string | Call | { fail: WalletFailureCode } | { hang: string };

interface WalletState {
  account: { providerName: string; model: string };
  approvedSites: Set<string>;
  steps: WalletStep[];
  connects: { provider?: string }[];
  chats: { messages: ChatMessage[]; tools?: ToolDefinition[] }[];
  stopped: number;
}
type WorkerScope = typeof globalThis & {
  wallet: WalletState;
  tellPages: (site: string) => void;
  disconnect: (site: string) => void;
};

export class WalletExtension {
  readonly #context: BrowserContext;
  readonly #worker: Worker;

  constructor(context: BrowserContext, worker: Worker) {
    this.#context = context;
    this.#worker = worker;
  }

  /** What the model answers, in order. */
  async script(...steps: WalletStep[]): Promise<void> {
    await this.#worker.evaluate((next) => {
      (globalThis as WorkerScope).wallet.steps = next;
    }, steps);
  }

  /** Approves the site before a test that is not about connecting. */
  async approveSite(): Promise<void> {
    await this.#worker.evaluate((site) => {
      (globalThis as WorkerScope).wallet.approvedSites.add(site);
    }, SITE);
  }

  /** The window in which the wallet asks about the site, once `open` made the page ask for it. */
  async windowAfter(open: () => Promise<void>): Promise<Page> {
    const [window] = await Promise.all([this.#context.waitForEvent('page'), open()]);
    await window.getByRole('button', { name: 'Approve' }).waitFor();
    return window;
  }

  /** The visitor picks another account in the wallet. */
  async switchAccount(providerName: string): Promise<void> {
    await this.#worker.evaluate(([name, site]) => {
      const { wallet, tellPages } = globalThis as WorkerScope;
      wallet.account = { providerName: name!, model: 'other-model' };
      tellPages(site!);
    }, [providerName, SITE]);
  }

  /** The visitor removes the site in the wallet. */
  async removeSite(): Promise<void> {
    await this.#worker.evaluate((site) => (globalThis as WorkerScope).disconnect(site), SITE);
  }

  /** What the wallet has seen so far. */
  seen() {
    return this.#worker.evaluate((site) => {
      const { connects, chats, stopped, approvedSites } = (globalThis as WorkerScope).wallet;
      return { connects, chats, stopped, approved: approvedSites.has(site) };
    }, SITE);
  }
}

export const test = base.extend<{ wallet: WalletExtension }>({
  // An extension needs a browser of its own, and the full Chromium rather than the smaller one the other tests use.
  context: async ({ baseURL, viewport }, use) => {
    const extension = `${import.meta.dirname}/extension`;
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium', baseURL, viewport, reducedMotion: 'reduce',
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
    await use(context);
    await context.close();
  },
  wallet: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await use(new WalletExtension(context, worker));
  },
});
