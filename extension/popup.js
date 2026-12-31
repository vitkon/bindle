for (const button of document.querySelectorAll('button')) {
  button.onclick = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const target = { tabId: tab.id };
    try {
      await chrome.scripting.executeScript({
        target,
        func: (format) => (globalThis.bindleFormat = format),
        args: [button.value],
      });
      await chrome.scripting.executeScript({ target, files: ['bindle.js'] });
      window.close();
    } catch {
      button.textContent = 'Open a book first'; // chrome:// pages refuse scripts
    }
  };
}
