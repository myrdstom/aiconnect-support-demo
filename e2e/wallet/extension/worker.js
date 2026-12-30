// The wallet itself: which sites the visitor approved, the account that answers, and a model that follows a script.
// The tests read and change `wallet` through walletExtension.ts.

const wallet = {
  account: { providerName: 'Claude', model: 'test-model' },
  approvedSites: new Set(),
  // What the model answers next, in order: words, a tool to call, a failure, or nothing until it is stopped.
  steps: [],
  // What the sites asked for.
  connects: [],
  chats: [],
  stopped: 0,
};
const pages = new Set();
const questions = new Map();

const failure = (code, status, message = code) => ({ code, status, message });
const linkOf = (site) => wallet.approvedSites.has(site) ? { connected: true, ...wallet.account } : { connected: false };

function tellPages(site) {
  for (const page of pages) {
    if (page.sender.origin === site) {
      page.postMessage({ kind: 'link', link: linkOf(site) });
    }
  }
}

/** Asks the visitor about a site in a window of the wallet's own. Closing the window leaves the question open. */
async function askVisitor(site, provider) {
  const address = `approve.html?${new URLSearchParams({ site, provider })}`;
  const { id } = await chrome.windows.create({ url: address, type: 'popup', width: 400, height: 500 });
  return new Promise((resolve) => questions.set(id, resolve));
}
chrome.windows.onRemoved.addListener((id) => {
  questions.get(id)?.('closed');
  questions.delete(id);
});
chrome.runtime.onMessage.addListener(({ answer }, { tab }) => {
  questions.get(tab.windowId)?.(answer);
  questions.delete(tab.windowId);
  void chrome.windows.remove(tab.windowId);
});

async function connect(site, params) {
  wallet.connects.push(params);
  if (!wallet.approvedSites.has(site)) {
    const answer = await askVisitor(site, params?.provider ?? '');
    if (answer !== 'approved') {
      const code = answer === 'closed' ? 'wallet_window_closed' : 'site_declined';
      throw { ...failure(code, 403), reason: answer };
    }
    wallet.approvedSites.add(site);
  }
  return linkOf(site);
}

function disconnect(site) {
  wallet.approvedSites.delete(site);
  tellPages(site);
}

function chat(site, params, onEvent) {
  if (!wallet.approvedSites.has(site)) {
    throw failure('site_not_connected', 401);
  }
  wallet.chats.push(params);
  const step = wallet.steps.shift() ?? 'The script has no more answers.';
  if (step.fail) {
    throw failure(step.fail, 429);
  }
  const { providerName, model } = wallet.account;
  onEvent({ kind: 'start', providerName, model });
  if (step.hang) {
    onEvent({ kind: 'text', delta: step.hang });
    return new Promise(() => {});
  }
  if (step.tool) {
    const toolCalls = [{ id: crypto.randomUUID(), name: step.tool, arguments: step.args }];
    return { message: { role: 'assistant', content: '', toolCalls }, finishReason: 'toolCalls', model };
  }
  // In pieces, as a model writes.
  for (const delta of step.match(/\S+\s*/g)) {
    onEvent({ kind: 'text', delta });
  }
  return { message: { role: 'assistant', content: step }, finishReason: 'stop', model };
}

const METHODS = { status: linkOf, connect, disconnect, chat };

chrome.runtime.onConnect.addListener((page) => {
  pages.add(page);
  page.onDisconnect.addListener(() => pages.delete(page));
  page.onMessage.addListener(async ({ kind, id, method, params }) => {
    if (kind === 'stop') {
      wallet.stopped += 1;
      return;
    }
    // A page that has closed or loaded again no longer listens.
    const reply = (message) => pages.has(page) && page.postMessage({ id, ...message });
    try {
      const result = await METHODS[method](page.sender.origin, params, (event) => reply({ kind: 'event', event }));
      reply({ kind: 'result', result });
    } catch (error) {
      reply({ kind: 'error', error: error instanceof Error ? failure('wallet_error', 500, error.message) : error });
    }
  });
});

Object.assign(globalThis, { wallet, tellPages, disconnect });
