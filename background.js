// Google Sheets API URL للحصول على مفتاح API
const API_KEY_SHEETS_URL = 'https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec';

// متغير لتخزين مفتاح API المسترجع
let cachedApiKey = null;
let lastApiKeyFetch = 0; // وقت آخر جلب للمفتاح (بالميللي ثانية)
const API_KEY_CACHE_DURATION = 5 * 60 * 1000; // مدة صلاحية المفتاح المخزن (5 دقائق)

// Flag to track if context menu has been created
let contextMenuCreated = false;
let pendingContextMenuUpdate = false;

// دالة للحصول على مفتاح API من Google Sheets
async function getApiKey() {
  const currentTime = Date.now();
  
  // إذا كان لدينا مفتاح مخزن مؤقتًا ولم تنتهي صلاحيته، استخدمه مباشرة
  if (cachedApiKey && (currentTime - lastApiKeyFetch < API_KEY_CACHE_DURATION)) {
    console.log(chrome.i18n.getMessage("usingCachedApiKey"));
    return cachedApiKey;
  }
  
  try {
    console.log(chrome.i18n.getMessage("fetchingApiKey"));
    const response = await fetch(API_KEY_SHEETS_URL);
    
    if (!response.ok) {
      throw new Error(`${chrome.i18n.getMessage("connectionError")}: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data && data.status === 'success' && data.key) {
      console.log(chrome.i18n.getMessage("apiKeyFetched"));
      
      // تخزين المفتاح في التخزين المحلي كنسخة احتياطية
      chrome.storage.local.set({ 'cachedApiKey': data.key, 'lastApiKeyFetch': currentTime });
      
      // تخزين المفتاح في الذاكرة
      cachedApiKey = data.key;
      lastApiKeyFetch = currentTime;
      
      return data.key;
    } else {
      throw new Error(chrome.i18n.getMessage("invalidResponseFormat"));
    }
  } catch (error) {
    console.error(`${chrome.i18n.getMessage("errorFetchingApiKey")}:`, error);
    
    // محاولة استخدام المفتاح المخزن محليًا
    try {
      const result = await chrome.storage.local.get(['cachedApiKey', 'lastApiKeyFetch']);
      if (result.cachedApiKey) {
        console.log(chrome.i18n.getMessage("usingLocallyStoredApiKey"));
        
        // تحديث المتغيرات العالمية
        cachedApiKey = result.cachedApiKey;
        lastApiKeyFetch = result.lastApiKeyFetch || 0;
        
        return result.cachedApiKey;
      }
    } catch (storageError) {
      console.error(`${chrome.i18n.getMessage("errorAccessingLocalStorage")}:`, storageError);
    }
    
    // إذا لم نتمكن من الحصول على المفتاح، نرجع خطأ
    throw new Error(chrome.i18n.getMessage("apiKeyFetchError"));
  }
}

// Function to clear API key cache and force a fresh fetch
function clearApiKeyCache() {
  console.log(chrome.i18n.getMessage("clearingApiKeyCache"));
  cachedApiKey = null;
  lastApiKeyFetch = 0;
  chrome.storage.local.remove(['cachedApiKey', 'lastApiKeyFetch']);
}

// Function to get the current preferred language
async function getCurrentLanguage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['preferredLanguage'], (data) => {
      const language = data.preferredLanguage || chrome.i18n.getUILanguage().split('-')[0];
      // If language is not one of our supported languages, default to French
      if (!['fr', 'en', 'ar', 'ru'].includes(language)) {
        resolve('fr');
      } else {
        resolve(language);
      }
    });
  });
}

// Function to create context menu with current language
async function createContextMenu() {
  // If there's already a pending update, don't start another one
  if (pendingContextMenuUpdate) {
    console.log("Context menu update already in progress, skipping...");
    return;
  }
  
  pendingContextMenuUpdate = true;
  
  try {
    console.log(chrome.i18n.getMessage("creatingContextMenu"));
    
    // Get current language
    const currentLanguage = await getCurrentLanguage();
    
    // Load translations for the current language
    let menuTitle = '';
    
    try {
      // Fetch translations from the appropriate locale file
      const response = await fetch(chrome.runtime.getURL(`_locales/${currentLanguage}/messages.json`));
      const translations = await response.json();
      
      if (translations && translations.searchWithImage && translations.searchWithImage.message) {
        menuTitle = translations.searchWithImage.message;
      } else {
        // Fallback to default i18n
        menuTitle = chrome.i18n.getMessage("searchWithImage");
      }
    } catch (error) {
      console.error('Error loading translations for context menu:', error);
      // Fallback to default i18n
      menuTitle = chrome.i18n.getMessage("searchWithImage");
    }
    
    // First, completely remove existing menu items
    await new Promise((resolve) => {
      chrome.contextMenus.removeAll(() => {
        contextMenuCreated = false;
        resolve();
      });
    });
    
    // Then create the new context menu item
    await new Promise((resolve, reject) => {
      chrome.contextMenus.create({
        id: "searchAliExpress",
        title: menuTitle,
        contexts: ["image"]
      }, () => {
        if (chrome.runtime.lastError) {
          console.error(`${chrome.i18n.getMessage("errorCreatingContextMenu")}: ${chrome.runtime.lastError.message}`);
          reject(chrome.runtime.lastError);
        } else {
          console.log(chrome.i18n.getMessage("contextMenuCreated"));
          contextMenuCreated = true;
          resolve();
        }
      });
    });
  } catch (error) {
    console.error(`${chrome.i18n.getMessage("exceptionCreatingContextMenu")}:`, error);
  } finally {
    pendingContextMenuUpdate = false;
  }
}

// Create context menu item when extension is installed
chrome.runtime.onInstalled.addListener(() => {
  console.log(chrome.i18n.getMessage("extensionInstalled"));
  createContextMenu();
});

// Also create context menu when service worker starts
// We don't need to call createContextMenu() here again since it's already called in onInstalled
// This was causing the duplicate ID error

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  console.log(`${chrome.i18n.getMessage("contextMenuClicked")}:`, info.menuItemId);
  if (info.menuItemId === "searchAliExpress") {
    const imageUrl = info.srcUrl;
    console.log(`${chrome.i18n.getMessage("imageUrl")}:`, imageUrl);
    
    // Open a new tab with loading message
    chrome.tabs.create({ url: 'loading.html' }, (newTab) => {
      // Store the image URL and tab ID in local storage
      chrome.storage.local.set({
        'pendingSearch': {
          imageUrl: imageUrl,
          tabId: newTab.id
        }
      }, () => {
        // Start the search process
        searchImageOnAliExpress(imageUrl, newTab.id);
      });
    });
  }
});

// Listen for message from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.contentScriptQuery === "fetchUrl") {
    fetch(request.url)
      .then(response => response.json())
      .then(data => sendResponse(data))
      .catch(error => sendResponse({ error: error.toString() }));
    return true; // Will respond asynchronously
  }
  
  // استجابة لطلب مسح ذاكرة التخزين المؤقت للمفتاح
  if (request.action === "clearApiKeyCache") {
    clearApiKeyCache();
    sendResponse({ success: true });
    return true;
  }
  
  // Handle language change message
  if (request.action === "languageChanged") {
    console.log(`Language changed to: ${request.language}`);
    
    // Recreate context menu with new language
    createContextMenu();
    
    sendResponse({ success: true });
    return true;
  }
});

// Function to search for the image on AliExpress using SerpAPI's Google Lens
async function searchImageOnAliExpress(imageUrl, tabId) {
  try {
    console.log(chrome.i18n.getMessage("startingImageSearch"));
    
    // Get API key
    const apiKey = await getApiKey();
    
    // Get current language
    const currentLanguage = await getCurrentLanguage();
    
    // Build the SerpAPI Google Lens URL
    const serpApiUrl = `https://serpapi.com/search.json?engine=google_lens&url=${encodeURIComponent(imageUrl)}&api_key=${apiKey}&hl=${currentLanguage}`;
    
    console.log(chrome.i18n.getMessage("fetchingSearchResults"));
    
    // Fetch search results
    const response = await fetch(serpApiUrl);
    
    if (!response.ok) {
      throw new Error(`${chrome.i18n.getMessage("connectionError")}: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(chrome.i18n.getMessage("receivedSearchResults"));
    
    // Check if we have visual matches
    if (data.visual_matches && data.visual_matches.length > 0) {
      console.log(`${chrome.i18n.getMessage("foundVisualMatches")}: ${data.visual_matches.length}`);
      
      // Filter for AliExpress and Temu results
      const aliexpressResults = data.visual_matches.filter(item => {
        const link = item.link || '';
        return link.includes('aliexpress.com') || link.includes('ae.com');
      });
      
      const temuResults = data.visual_matches.filter(item => {
        const link = item.link || '';
        return link.includes('temu.com');
      });
      
      console.log(`${chrome.i18n.getMessage("aliexpressResultsCount")}: ${aliexpressResults.length}`);
      console.log(`${chrome.i18n.getMessage("temuResultsCount")}: ${temuResults.length}`);
      
      // If we have a page_token, fetch additional results
      let additionalResults = [];
      if (data.serpapi_pagination && data.serpapi_pagination.next_page_token) {
        console.log(chrome.i18n.getMessage("fetchingAdditionalResults"));
        additionalResults = await fetchAdditionalResults(imageUrl, data.serpapi_pagination.next_page_token);
      }
      
      // Combine all results
      const combinedAliExpressResults = [...aliexpressResults, ...additionalResults.filter(item => {
        const link = item.link || '';
        return link.includes('aliexpress.com') || link.includes('ae.com');
      })];
      
      const combinedTemuResults = [...temuResults, ...additionalResults.filter(item => {
        const link = item.link || '';
        return link.includes('temu.com');
      })];
      
      // Store results in local storage
      chrome.storage.local.set({
        'searchResults': {
          aliexpressResults: combinedAliExpressResults,
          temuResults: combinedTemuResults,
          searchImageUrl: imageUrl,
          searchTerm: data.search_parameters?.q || chrome.i18n.getMessage("imageSearch")
        }
      }, () => {
        // Redirect to results page
        chrome.tabs.update(tabId, { url: 'results.html' });
      });
    } else if (data.search_parameters && data.search_parameters.q) {
      // If no visual matches but we have a search term, try keyword search
      console.log(chrome.i18n.getMessage("noVisualMatchesUsingKeyword"));
      await searchWithKeyword(data.search_parameters.q, imageUrl, tabId, apiKey);
    } else {
      // No results at all
      handleError(chrome.i18n.getMessage("noResultsFound"), tabId);
    }
  } catch (error) {
    console.error(`${chrome.i18n.getMessage("errorSearchingImage")}:`, error);
    handleError(error.message, tabId);
  }
}

// Function to search for products using a keyword
async function searchWithKeyword(keyword, imageUrl, tabId, apiKey, pageToken = null) {
  try {
    console.log(`${chrome.i18n.getMessage("searchingWithKeyword")}: ${keyword}`);
    
    // Get current language
    const currentLanguage = await getCurrentLanguage();
    
    // Build the SerpAPI Google Shopping URL
    let serpApiUrl = `https://serpapi.com/search.json?engine=google_shopping&q=${encodeURIComponent(keyword)}&api_key=${apiKey}&hl=${currentLanguage}`;
    
    if (pageToken) {
      serpApiUrl += `&page_token=${pageToken}`;
    }
    
    // Fetch search results
    const response = await fetch(serpApiUrl);
    
    if (!response.ok) {
      throw new Error(`${chrome.i18n.getMessage("connectionError")}: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Check if we have shopping results
    if (data.shopping_results && data.shopping_results.length > 0) {
      console.log(`${chrome.i18n.getMessage("foundShoppingResults")}: ${data.shopping_results.length}`);
      
      // Filter for AliExpress and Temu results
      const aliexpressResults = data.shopping_results.filter(item => {
        const link = item.link || '';
        return link.includes('aliexpress.com') || link.includes('ae.com');
      });
      
      const temuResults = data.shopping_results.filter(item => {
        const link = item.link || '';
        return link.includes('temu.com');
      });
      
      // Store results in local storage
      chrome.storage.local.set({
        'searchResults': {
          aliexpressResults: aliexpressResults,
          temuResults: temuResults,
          searchImageUrl: imageUrl,
          searchTerm: keyword
        }
      }, () => {
        // Redirect to results page
        chrome.tabs.update(tabId, { url: 'results.html' });
      });
    } else {
      // No results found
      handleError(chrome.i18n.getMessage("noResultsFound"), tabId);
    }
  } catch (error) {
    console.error(`${chrome.i18n.getMessage("errorSearchingKeyword")}:`, error);
    handleError(error.message, tabId);
  }
}

// Function to fetch additional results using page_token
async function fetchAdditionalResults(imageUrl, nextPageToken, maxPages = 2) {
  try {
    let allResults = [];
    let currentPageToken = nextPageToken;
    let currentPage = 1;
    
    // Get API key
    const apiKey = await getApiKey();
    
    // Get current language
    const currentLanguage = await getCurrentLanguage();
    
    while (currentPageToken && currentPage <= maxPages) {
      console.log(`${chrome.i18n.getMessage("fetchingResultsPage")} ${currentPage}`);
      
      // Build the SerpAPI Google Lens URL with page_token
      const serpApiUrl = `https://serpapi.com/search.json?engine=google_lens&url=${encodeURIComponent(imageUrl)}&api_key=${apiKey}&page_token=${currentPageToken}&hl=${currentLanguage}`;
      
      // Fetch search results
      const response = await fetch(serpApiUrl);
      
      if (!response.ok) {
        throw new Error(`${chrome.i18n.getMessage("connectionError")}: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Add visual matches to results
      if (data.visual_matches && data.visual_matches.length > 0) {
        allResults = [...allResults, ...data.visual_matches];
      }
      
      // Update page token for next page
      currentPageToken = data.serpapi_pagination?.next_page_token;
      currentPage++;
    }
    
    return allResults;
  } catch (error) {
    console.error(`${chrome.i18n.getMessage("errorFetchingAdditionalResults")}:`, error);
    return [];
  }
}

// Helper function to handle errors
function handleError(errorMessage, tabId) {
  // Store error in local storage
  chrome.storage.local.set({
    'searchResults': {
      error: errorMessage
    }
  }, () => {
    // Redirect to results page to show error
    chrome.tabs.update(tabId, { url: 'results.html' });
  });
}
