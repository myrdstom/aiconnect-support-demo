// Carries messages between the page and the extension's worker, which cannot reach each other.

const worker = chrome.runtime.connect();
worker.onMessage.addListener((message) => window.postMessage({ to: 'page', ...message }, location.origin));
window.addEventListener('message', ({ source, data }) => {
  if (source === window && data?.to === 'test-wallet') {
    worker.postMessage(data);
  }
});
