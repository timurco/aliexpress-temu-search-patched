// i18n.js - Internationalization utilities

// Get message from locale
function getMessage(messageName, substitutions) {
  return chrome.i18n.getMessage(messageName, substitutions);
}

// Initialize i18n on page load
function initI18n() {
  // Get preferred language from storage
  chrome.storage.local.get(['preferredLanguage'], (data) => {
    const language = data.preferredLanguage;
    
    if (language) {
      // Set document language and direction
      applyLanguageDirection(language);
      
      // Load translations from the preferred language file
      loadTranslations(language);
    } else {
      // Use default Chrome i18n
      applyDefaultTranslations();
    }
  });
}

// Apply default translations using Chrome i18n API
function applyDefaultTranslations() {
  // Get all elements with data-i18n attribute
  const elements = document.querySelectorAll('[data-i18n]');
  
  // Replace content with localized strings
  elements.forEach(element => {
    const messageName = element.getAttribute('data-i18n');
    const message = getMessage(messageName);
    
    if (message) {
      // If the element has children, only replace the text content
      if (element.children.length > 0) {
        // Find all text nodes and replace only the first one
        const textNodes = Array.from(element.childNodes)
          .filter(node => node.nodeType === Node.TEXT_NODE);
        
        if (textNodes.length > 0) {
          textNodes[0].nodeValue = message;
        } else {
          // If no text nodes, prepend the message
          element.prepend(message);
        }
      } else {
        // If no children, replace the entire content
        element.textContent = message;
      }
    }
  });
  
  // Handle placeholders in attributes
  const elementsWithPlaceholders = document.querySelectorAll('[data-i18n-attr]');
  elementsWithPlaceholders.forEach(element => {
    const attrData = element.getAttribute('data-i18n-attr').split(',');
    
    attrData.forEach(item => {
      const [attr, messageName] = item.split(':');
      if (attr && messageName) {
        const message = getMessage(messageName);
        if (message) {
          element.setAttribute(attr, message);
        }
      }
    });
  });
}

// Load translations from specific language file
function loadTranslations(language) {
  // Fetch the translations file
  fetch(chrome.runtime.getURL(`_locales/${language}/messages.json`))
    .then(response => response.json())
    .then(translations => {
      // Apply translations to all elements with data-i18n attribute
      const elements = document.querySelectorAll('[data-i18n]');
      elements.forEach(element => {
        const messageName = element.getAttribute('data-i18n');
        if (translations[messageName] && translations[messageName].message) {
          // If the element has children, only replace the text content
          if (element.children.length > 0) {
            // Find all text nodes and replace only the first one
            const textNodes = Array.from(element.childNodes)
              .filter(node => node.nodeType === Node.TEXT_NODE);
            
            if (textNodes.length > 0) {
              textNodes[0].nodeValue = translations[messageName].message;
            } else {
              // If no text nodes, prepend the message
              element.prepend(translations[messageName].message);
            }
          } else {
            // If no children, replace the entire content
            element.textContent = translations[messageName].message;
          }
        }
      });
      
      // Handle placeholders in attributes
      const elementsWithPlaceholders = document.querySelectorAll('[data-i18n-attr]');
      elementsWithPlaceholders.forEach(element => {
        const attrData = element.getAttribute('data-i18n-attr').split(',');
        
        attrData.forEach(item => {
          const [attr, messageName] = item.split(':');
          if (attr && messageName && translations[messageName]) {
            element.setAttribute(attr, translations[messageName].message);
          }
        });
      });
    })
    .catch(error => {
      console.error('Error loading translations:', error);
      // Fallback to default translations
      applyDefaultTranslations();
    });
}

// Apply language direction based on language code
function applyLanguageDirection(language) {
  // Set RTL for Arabic
  if (language === 'ar') {
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', language);
  } else {
    document.documentElement.setAttribute('dir', 'ltr');
    document.documentElement.setAttribute('lang', language);
  }
}

// Save language preference
function saveLanguagePreference(language) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ 'preferredLanguage': language }, () => {
      console.log('Language preference saved: ' + language);
      resolve();
    });
  });
}

// Get language preference
function getLanguagePreference(callback) {
  chrome.storage.local.get(['preferredLanguage'], (data) => {
    const language = data.preferredLanguage || chrome.i18n.getUILanguage().split('-')[0];
    callback(language);
  });
}

// Change language
async function changeLanguage(language) {
  // Save preference
  await saveLanguagePreference(language);
  
  // Apply direction
  applyLanguageDirection(language);
  
  // Load translations
  loadTranslations(language);
  
  // Notify background script about language change
  chrome.runtime.sendMessage({ 
    action: 'languageChanged', 
    language: language 
  });
  
  // Reload page after a short delay
  setTimeout(() => {
    window.location.reload();
  }, 300);
}

// Initialize language selector
function initLanguageSelector() {
  const languageSelector = document.getElementById('language-selector');
  if (languageSelector) {
    // Set initial value based on stored preference
    getLanguagePreference((language) => {
      // Only set if it's one of our supported languages
      if (['fr', 'en', 'ar', 'ru'].includes(language)) {
        languageSelector.value = language;
      } else {
        languageSelector.value = 'fr'; // Default to French
      }
    });
    
    // Add change event listener
    languageSelector.addEventListener('change', (e) => {
      const selectedLanguage = e.target.value;
      changeLanguage(selectedLanguage);
    });
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initLanguageSelector();
});
