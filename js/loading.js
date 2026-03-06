// loading.js - Handle loading page initialization

document.addEventListener('DOMContentLoaded', function() {
  // Initialize i18n
  if (typeof initI18n === 'function') {
    initI18n();
  } else {
    // Fallback initialization if i18n.js hasn't loaded yet
    chrome.storage.local.get(['preferredLanguage'], function(data) {
      const language = data.preferredLanguage || chrome.i18n.getUILanguage().split('-')[0];
      
      // Set RTL for Arabic
      if (language === 'ar') {
        document.documentElement.setAttribute('dir', 'rtl');
        document.documentElement.classList.add('rtl');
        document.documentElement.classList.remove('ltr');
      } else {
        document.documentElement.setAttribute('dir', 'ltr');
        document.documentElement.classList.add('ltr');
        document.documentElement.classList.remove('rtl');
      }
      
      // Set language attribute
      document.documentElement.setAttribute('lang', language);
      
      // Add specific language class to body
      document.body.className = '';
      document.body.classList.add(`lang-${language}`);
      
      // Apply translations
      const elements = document.querySelectorAll('[data-i18n]');
      elements.forEach(element => {
        const messageName = element.getAttribute('data-i18n');
        const message = chrome.i18n.getMessage(messageName);
        if (message) {
          element.textContent = message;
        }
      });
      
      // Apply translations to document title
      const titleElement = document.querySelector('title[data-i18n]');
      if (titleElement) {
        const messageName = titleElement.getAttribute('data-i18n');
        const message = chrome.i18n.getMessage(messageName);
        if (message) {
          document.title = message;
        }
      }
    });
  }
});
