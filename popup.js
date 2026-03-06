/**
 * Script to manage popup window functionality
 */

document.addEventListener('DOMContentLoaded', function() {
  // Initialize i18n
  initI18n();
  
  // Get UI elements
  const refreshButton = document.getElementById('refreshApiKey');
  const statusElement = document.getElementById('status');
  const languageSelector = document.getElementById('language-selector');
  
  // Add event listener for API key refresh button
  refreshButton.addEventListener('click', function() {
    // Show updating status
    statusElement.textContent = chrome.i18n.getMessage('updatingApiKey');
    statusElement.style.color = '#FF9800';
    
    // Send message to background script to clear API key cache
    chrome.runtime.sendMessage({ action: 'clearApiKeyCache' }, function(response) {
      if (response && response.success) {
        // Update success status
        statusElement.textContent = chrome.i18n.getMessage('apiKeyUpdated');
        statusElement.style.color = '#4CAF50';
        
        // Hide message after 3 seconds
        setTimeout(function() {
          statusElement.textContent = '';
        }, 3000);
      } else {
        // Update failure status
        statusElement.textContent = chrome.i18n.getMessage('apiKeyUpdateFailed');
        statusElement.style.color = '#F44336';
        
        // Hide message after 3 seconds
        setTimeout(function() {
          statusElement.textContent = '';
        }, 3000);
      }
    });
  });
  
  // Language selector functionality
  if (languageSelector) {
    // Load saved language preference
    chrome.storage.local.get(['preferredLanguage'], (data) => {
      const supportedLanguages = ['fr', 'en', 'ar', 'ru'];
      let currentLanguage;
      
      if (data.preferredLanguage && supportedLanguages.includes(data.preferredLanguage)) {
        currentLanguage = data.preferredLanguage;
      } else {
        // Try to get browser language
        const browserLanguage = chrome.i18n.getUILanguage().split('-')[0];
        
        // If browser language is supported, use it
        if (supportedLanguages.includes(browserLanguage)) {
          currentLanguage = browserLanguage;
        } else {
          // Default to French
          currentLanguage = 'fr';
        }
        
        // Save the detected language preference
        chrome.storage.local.set({ 'preferredLanguage': currentLanguage });
      }
      
      // Update the language selector UI
      languageSelector.value = currentLanguage;
      
      // Apply language direction based on current language
      applyLanguageDirection(currentLanguage);
      
      // Apply translations to all elements with data-i18n attribute
      updateTranslations(currentLanguage);
    });
    
    // Add event listener for language change
    languageSelector.addEventListener('change', (e) => {
      const selectedLanguage = e.target.value;
      
      // Save the language preference
      chrome.storage.local.set({ 'preferredLanguage': selectedLanguage }, () => {
        console.log('Language preference saved: ' + selectedLanguage);
        
        // Apply language change immediately
        applyLanguage(selectedLanguage);
      });
    });
  }
  
  // Function to initialize i18n
  function initI18n() {
    // Set document direction based on language
    chrome.storage.local.get(['preferredLanguage'], (data) => {
      const supportedLanguages = ['fr', 'en', 'ar', 'ru'];
      let language;
      
      if (data.preferredLanguage && supportedLanguages.includes(data.preferredLanguage)) {
        language = data.preferredLanguage;
      } else {
        const browserLanguage = chrome.i18n.getUILanguage().split('-')[0];
        language = supportedLanguages.includes(browserLanguage) ? browserLanguage : 'fr';
      }
      
      applyLanguageDirection(language);
    });
  }
  
  // Function to apply language direction
  function applyLanguageDirection(language) {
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
    
    // Add specific language class to body for CSS targeting
    document.body.className = '';
    document.body.classList.add(`lang-${language}`);
  }
  
  // Function to update all translations based on data-i18n attributes
  function updateTranslations(forcedLanguage = null) {
    const getLanguage = new Promise((resolve) => {
      if (forcedLanguage) {
        resolve(forcedLanguage);
      } else {
        chrome.storage.local.get(['preferredLanguage'], (data) => {
          const supportedLanguages = ['fr', 'en', 'ar', 'ru'];
          let language;
          
          if (data.preferredLanguage && supportedLanguages.includes(data.preferredLanguage)) {
            language = data.preferredLanguage;
          } else {
            const browserLanguage = chrome.i18n.getUILanguage().split('-')[0];
            language = supportedLanguages.includes(browserLanguage) ? browserLanguage : 'fr';
          }
          
          resolve(language);
        });
      }
    });
    
    getLanguage.then(language => {
      console.log(`Updating translations for language: ${language}`);
      
      // Get all elements with data-i18n attribute
      const elements = document.querySelectorAll('[data-i18n]');
      
      // Fetch translations from the appropriate locale file
      fetch(chrome.runtime.getURL(`_locales/${language}/messages.json`))
        .then(response => {
          if (!response.ok) {
            throw new Error(`Failed to load translations for ${language}`);
          }
          return response.json();
        })
        .then(translations => {
          // Update each element with its translation
          elements.forEach(element => {
            const messageName = element.getAttribute('data-i18n');
            
            if (translations[messageName] && translations[messageName].message) {
              // Apply translation to element text content
              element.textContent = translations[messageName].message;
              
              // Check if there are any attributes to translate
              const attributesToTranslate = element.getAttribute('data-i18n-attrs');
              if (attributesToTranslate) {
                const attrPairs = attributesToTranslate.split(',');
                attrPairs.forEach(pair => {
                  const [attr, msgKey] = pair.trim().split(':');
                  if (attr && msgKey && translations[msgKey] && translations[msgKey].message) {
                    element.setAttribute(attr, translations[msgKey].message);
                  }
                });
              }
            } else {
              // Fallback to Chrome's built-in i18n API
              const chromeMessage = chrome.i18n.getMessage(messageName);
              if (chromeMessage) {
                element.textContent = chromeMessage;
              } else {
                console.warn(`Missing translation for: ${messageName} in language: ${language}`);
              }
            }
          });
        })
        .catch(error => {
          console.error('Error loading translations:', error);
          
          // Fallback to Chrome's built-in i18n API
          elements.forEach(element => {
            const messageName = element.getAttribute('data-i18n');
            const chromeMessage = chrome.i18n.getMessage(messageName);
            if (chromeMessage) {
              element.textContent = chromeMessage;
            }
          });
        });
    });
  }
  
  // Function to apply language change
  function applyLanguage(language) {
    console.log(`Applying language change to: ${language}`);
    
    // Set language direction
    applyLanguageDirection(language);
    
    // Update all translations with the new language
    updateTranslations(language);
    
    // Notify background script about language change
    chrome.runtime.sendMessage({ 
      action: 'languageChanged', 
      language: language 
    }, (response) => {
      console.log('Background script response to language change:', response);
    });
    
    // Reload the popup to ensure all translations are applied correctly
    setTimeout(() => {
      window.location.reload();
    }, 300);
  }
});
