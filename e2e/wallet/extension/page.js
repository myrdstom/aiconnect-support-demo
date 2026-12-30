// Gives the page `window.aiwallet`, as AI Wallet does. Each request goes through the relay to the extension's worker.

{
  const requests = new Map();
  const listeners = new Set();
  const send = (message) => window.postMessage({ to: 'test-wallet', ...message }, location.origin);

  window.addEventListener('message', ({ source, data }) => {
    if (source !== window || data?.to !== 'page') {
      return;
    }
    if (data.kind === 'link') {
      listeners.forEach((listener) => listener(data.link));
      return;
    }
    const request = requests.get(data.id);
    if (data.kind === 'event') {
      request?.onEvent?.(data.event);
      return;
    }
    requests.delete(data.id);
    if (data.kind === 'result') {
      request?.resolve(data.result);
    } else {
      request?.reject(Object.assign(new Error(data.error.message), data.error));
    }
  });

  window.aiwallet = {
    isAIWallet: true,
    host: 'extension',
    opensOnAccount: true,
    request: (method, params, onEvent, signal) => new Promise((resolve, reject) => {
      const id = crypto.randomUUID();
      requests.set(id, { resolve, reject, onEvent });
      signal?.addEventListener('abort', () => {
        requests.delete(id);
        send({ kind: 'stop', id });
        reject(signal.reason);
      });
      send({ kind: 'request', id, method, params });
    }),
    onLink: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  window.dispatchEvent(new CustomEvent('aiwallet:announce', { detail: window.aiwallet }));
}
