// This content script helps with message passing between the extension pages and the background script
// It's intentionally kept minimal as most of the functionality is in the background script

// Listen for messages from the extension pages
window.addEventListener('message', function(event) {
  // Only accept messages from our extension pages
  if (event.source !== window) return;
  
  if (event.data.type && event.data.type === 'FROM_PAGE') {
    chrome.runtime.sendMessage(event.data.content, function(response) {
      window.postMessage({
        type: 'FROM_EXTENSION',
        content: response
      }, '*');
    });
  }
});
