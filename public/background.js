chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-command-palette' && tab?.id !== undefined) {
    chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_COMMAND_PALETTE' }).catch(() => {});
  }
});
