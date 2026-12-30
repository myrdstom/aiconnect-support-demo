const asked = new URLSearchParams(location.search);
document.querySelector('h1').textContent = `Let ${asked.get('site')} use your AI?`;
document.querySelector('p').textContent = `Account: ${asked.get('provider')}`;
for (const button of document.querySelectorAll('button')) {
  button.addEventListener('click', () => chrome.runtime.sendMessage({ answer: button.value }));
}
