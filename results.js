document.addEventListener('DOMContentLoaded', () => {
  // Get elements
  const searchInfoElement = document.getElementById('search-info'); 
  const errorContainer = document.getElementById('error-container');
  const productsContainer = document.getElementById('products-container'); 
  const noResults = document.getElementById('no-results');
  const previewImage = document.getElementById('preview-image');
  const uploadText = document.querySelector('.upload-text');
  
  // Get search results from storage
  chrome.storage.local.get(['searchResults', 'preferredLanguage'], (data) => {
    const results = data.searchResults;
    
    // Set language if stored
    if (data.preferredLanguage) {
      document.getElementById('language-selector').value = data.preferredLanguage;
      // Apply language direction
      if (typeof applyLanguageDirection === 'function') {
        applyLanguageDirection(data.preferredLanguage);
      }
    }
    
    if (!results) {
      showError(chrome.i18n.getMessage('errorMessage'));
      return;
    }
    
    if (results.error) {
      showError(results.error);
      return;
    }
    
    console.log("Search Results:", JSON.stringify(results, null, 2));
    
    // عرض الصورة التي تم الاعتماد عليها في البحث
    if (results.searchImageUrl) {
      previewImage.src = results.searchImageUrl;
      previewImage.style.display = 'block';
      previewImage.style.maxWidth = '100%';
      previewImage.style.maxHeight = '200px';
      previewImage.style.borderRadius = '8px';
      previewImage.style.margin = '0 auto';
      
      // إضافة وظيفة لفتح الصورة في نافذة منبثقة عند النقر عليها
      previewImage.addEventListener('click', () => {
        openImageModal(results.searchImageUrl);
      });
      
      // تغيير نص "تحميل صورة جديدة" إلى "الصورة المستخدمة في البحث"
      if (uploadText) {
        uploadText.style.display = 'block';
      }
    }
    
    // Update search info - check if element exists first
    if (results.searchTerm && searchInfoElement) {
      searchInfoElement.textContent = chrome.i18n.getMessage('searchResults', [results.searchTerm]);
    }
    
    // جمع وعرض جميع المنتجات
    const allProducts = [];
    
    // إضافة منتجات AliExpress
    if (results.aliexpressResults && results.aliexpressResults.length > 0) {
      console.log("Adding AliExpress results:", results.aliexpressResults.length);
      results.aliexpressResults.forEach(product => {
        if (isAliExpressProduct(product)) {
          allProducts.push({
            product: product,
            source: 'aliexpress'
          });
        }
      });
    }
    
    // إضافة منتجات Temu
    if (results.temuResults && results.temuResults.length > 0) {
      console.log("Adding Temu results:", results.temuResults.length);
      results.temuResults.forEach(product => {
        if (isTemuProduct(product)) {
          allProducts.push({
            product: product,
            source: 'temu'
          });
        }
      });
    }
    
    // عرض جميع المنتجات
    if (allProducts.length > 0) {
      console.log("Displaying all products:", allProducts.length);
      displayAllProducts(allProducts);
      
      // Add debug button to check visibility
      addDebugButton();
    } else {
      console.log("No products to display");
      noResults.style.display = 'block';
    }
  });
  
  function showError(message) {
    errorContainer.textContent = message;
    errorContainer.style.display = 'block';
    noResults.style.display = 'block';
  }
  
  function displayAllProducts(products) {
    // Clear container first
    productsContainer.innerHTML = '';
    
    // Shuffle products to mix AliExpress and Temu results
    shuffleArray(products);
    
    // Create and append product cards
    products.forEach(item => {
      const productCard = createProductCard(item.product, item.source);
      productsContainer.appendChild(productCard);
    });
    
    // Show container
    productsContainer.style.display = 'grid';
  }
  
  // دالة لخلط المصفوفة بشكل عشوائي
  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
  
  function createProductCard(product, source = 'aliexpress') {
    const card = document.createElement('div');
    card.className = 'product-card';
    
    // Get language for price formatting
    chrome.storage.local.get(['preferredLanguage'], (data) => {
      const language = data.preferredLanguage || chrome.i18n.getUILanguage().split('-')[0];
      
      // Format price based on language
      let formattedPrice = '';
      if (product.price) {
        try {
          // Check if price is already an object and handle it
          if (typeof product.price === 'object') {
            // If price is an object, try to extract a usable string value
            if (product.price.hasOwnProperty('current_price')) {
              formattedPrice = product.price.current_price.toString().replace(/\*/g, '');
            } else if (product.price.hasOwnProperty('value')) {
              formattedPrice = product.price.value.toString().replace(/\*/g, '');
            } else {
              // Default fallback if we can't extract a specific value
              formattedPrice = chrome.i18n.getMessage('priceNotAvailable');
            }
          } else {
            // Remove asterisks from the price string
            const cleanPrice = product.price.toString().replace(/\*/g, '');
            
            // Normal string price handling
            const priceValue = parseFloat(cleanPrice.replace(/[^\d.,]/g, '').replace(',', '.'));
            if (!isNaN(priceValue)) {
              // Format based on language
              if (language === 'ar') {
                formattedPrice = `${priceValue.toFixed(2)} $`;
              } else if (language === 'ru') {
                formattedPrice = `${priceValue.toFixed(2)} $`;
              } else if (language === 'fr') {
                formattedPrice = `${priceValue.toFixed(2)} €`;
              } else {
                formattedPrice = `$${priceValue.toFixed(2)}`;
              }
            } else {
              formattedPrice = cleanPrice;
            }
          }
        } catch (e) {
          console.error("Error formatting price:", e);
          // Safe fallback for any price, removing asterisks
          formattedPrice = typeof product.price === 'object' ? 
            chrome.i18n.getMessage('priceNotAvailable') : 
            product.price.toString().replace(/\*/g, '');
        }
      }
      
      // إضافة شعار المتجر مع آلية احتياطية في حالة عدم وجود الصورة
      let storeLogo = '';
      if (source === 'aliexpress') {
        // Create store logo without inline event handlers
        storeLogo = `<span class="store-logo-container">
          <img src="images/icon80-20.jpg" 
               alt="AliExpress" 
               class="store-logo store-logo-image" 
               data-store="aliexpress"
               style="height: 20px; margin-right: 5px;">
          <span class="store-name-fallback" style="display:none; font-weight: bold; color: #ff4747;">AliExpress</span>
        </span>`;
      } else if (source === 'temu') {
        storeLogo = `<span class="store-logo-container">
          <img src="images/temu80-20.jpg" 
               alt="Temu" 
               class="store-logo store-logo-image" 
               data-store="temu"
               style="height: 20px; margin-right: 5px;">
          <span class="store-name-fallback" style="display:none; font-weight: bold; color: #ff4747;">Temu</span>
        </span>`;
      }
      
      // Create card content
      card.innerHTML = `
        <div class="product-link">
          <div class="product-image-container">
            <img src="${product.thumbnail}" alt="${typeof product.title === 'string' ? product.title : chrome.i18n.getMessage('productImage')}" class="product-image">
            <div class="source-badge ${source}">${source.charAt(0).toUpperCase() + source.slice(1)}</div>
          </div>
          <div class="product-info">
            <h3 class="product-title">${typeof product.title === 'string' ? product.title : chrome.i18n.getMessage('noTitle')}</h3>
            <p class="product-price">${formattedPrice || chrome.i18n.getMessage('priceNotAvailable')}</p>
            <div class="product-source">${storeLogo}</div>
            <a href="${getAffiliateLink(product.link, source)}" target="_blank" class="product-button" data-i18n="viewProduct"></a>
          </div>
        </div>
      `;
      
      // Initialize the button text immediately after creating the card
      const viewProductButton = card.querySelector('.product-button');
      if (viewProductButton) {
        const buttonText = chrome.i18n.getMessage('viewProduct');
        if (buttonText) {
          viewProductButton.textContent = buttonText;
        }
      }
      
      // Add event listeners for share button if needed
      const shareButton = card.querySelector('.share-button');
      if (shareButton) {
        shareButton.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          
          // Use Web Share API if available
          if (navigator.share) {
            navigator.share({
              title: product.title || chrome.i18n.getMessage('shareProduct'),
              url: product.link
            });
          } else {
            // Fallback - copy to clipboard
            navigator.clipboard.writeText(product.link).then(() => {
              alert(chrome.i18n.getMessage('linkCopied'));
            });
          }
        });
      }
      
      // Add event listener for store logo image error
      const storeLogoImage = card.querySelector('.store-logo-image');
      if (storeLogoImage) {
        storeLogoImage.addEventListener('error', () => {
          const storeNameFallback = card.querySelector('.store-name-fallback');
          if (storeNameFallback) {
            storeNameFallback.style.display = 'inline';
          }
          storeLogoImage.style.display = 'none';
        });
      }
    });
    
    return card;
  }
  
  // Function to get direct product link (affiliate redirects removed)
  function getAffiliateLink(link, source) {
    return link;
  }
  
  // Add a debug button to check element visibility
  function addDebugButton() {
    const debugButton = document.createElement('button');
    debugButton.textContent = 'Debug UI';
    debugButton.style.position = 'fixed';
    debugButton.style.bottom = '10px';
    debugButton.style.right = '10px';
    debugButton.style.zIndex = '9999';
    debugButton.style.padding = '5px 10px';
    debugButton.style.backgroundColor = '#f0f0f0';
    debugButton.style.border = '1px solid #ccc';
    debugButton.style.borderRadius = '4px';
    debugButton.style.cursor = 'pointer';
    debugButton.style.fontSize = '12px';
    debugButton.style.display = 'none'; // Hidden by default
    
    // Show button with Ctrl+Shift+D
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') {
        debugButton.style.display = debugButton.style.display === 'none' ? 'block' : 'none';
      }
    });
    
    debugButton.addEventListener('click', () => {
      // Check all product cards
      const cards = document.querySelectorAll('.product-card');
      console.log(`Found ${cards.length} product cards`);
      
      cards.forEach((card, index) => {
        console.log(`Card ${index}:`);
        console.log(`- Title visible: ${isVisible(card.querySelector('.product-title'))}`);
        console.log(`- Price visible: ${isVisible(card.querySelector('.product-price'))}`);
        console.log(`- Button visible: ${isVisible(card.querySelector('.product-button'))}`);
        console.log(`- Source visible: ${isVisible(card.querySelector('.product-source'))}`);
      });
      
      function isVisible(el) {
        if (!el) return 'Element not found';
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
      }
    });
    
    document.body.appendChild(debugButton);
  }
  
  // دالة لفتح الصورة في نافذة منبثقة
  function openImageModal(imageUrl) {
    // إنشاء عناصر النافذة المنبثقة
    const modal = document.createElement('div');
    modal.className = 'image-modal';
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100%';
    modal.style.height = '100%';
    modal.style.backgroundColor = 'rgba(0,0,0,0.8)';
    modal.style.display = 'flex';
    modal.style.justifyContent = 'center';
    modal.style.alignItems = 'center';
    modal.style.zIndex = '9999';
    
    // إنشاء عنصر الصورة
    const img = document.createElement('img');
    img.src = imageUrl;
    img.style.maxWidth = '90%';
    img.style.maxHeight = '90%';
    img.style.objectFit = 'contain';
    img.style.border = '2px solid white';
    img.style.borderRadius = '4px';
    
    // إضافة زر الإغلاق
    const closeButton = document.createElement('button');
    closeButton.textContent = '×';
    closeButton.style.position = 'absolute';
    closeButton.style.top = '20px';
    closeButton.style.right = '20px';
    closeButton.style.backgroundColor = 'transparent';
    closeButton.style.border = 'none';
    closeButton.style.color = 'white';
    closeButton.style.fontSize = '30px';
    closeButton.style.cursor = 'pointer';
    
    // إضافة العناصر إلى النافذة المنبثقة
    modal.appendChild(img);
    modal.appendChild(closeButton);
    document.body.appendChild(modal);
    
    // إضافة وظيفة الإغلاق
    closeButton.addEventListener('click', () => {
      document.body.removeChild(modal);
    });
    
    // إغلاق النافذة عند النقر خارج الصورة
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });
  }
  
  function isAliExpressProduct(product) {
    if (!product) return false;
    
    // تحقق من وجود رابط
    if (!product.link) return false;
    
    // تحقق مما إذا كان الرابط يحتوي على aliexpress.com أو ae.com
    const link = product.link.toLowerCase();
    if (link.includes('aliexpress.com') || link.includes('ae.com')) {
      return true;
    }
    
    // تحقق من المصدر إذا كان موجودًا
    if (product.source && typeof product.source === 'string') {
      const source = product.source.toLowerCase();
      return source.includes('aliexpress') || source.includes('ae.com');
    }
    
    return false;
  }
  
  function isTemuProduct(product) {
    if (!product) return false;
    
    // تحقق من وجود رابط
    if (!product.link) return false;
    
    // تحقق مما إذا كان الرابط يحتوي على temu.com
    const link = product.link.toLowerCase();
    if (link.includes('temu.com')) {
      return true;
    }
    
    // تحقق من المصدر إذا كان موجودًا
    if (product.source && typeof product.source === 'string') {
      const source = product.source.toLowerCase();
      return source.includes('temu');
    }
    
    return false;
  }
  
  // Language selector functionality
  const languageSelector = document.getElementById('language-selector');
  if (languageSelector) {
    languageSelector.addEventListener('change', (e) => {
      const selectedLanguage = e.target.value;
      
      // Save language preference
      chrome.storage.local.set({ 'preferredLanguage': selectedLanguage }, () => {
        console.log(`Language preference saved: ${selectedLanguage}`);
        
        // Apply language direction
        applyLanguageDirection(selectedLanguage);
        
        // Update translations without reloading the page
        updateTranslations(selectedLanguage);
        
        // Notify background script about language change
        chrome.runtime.sendMessage({ 
          action: 'languageChanged', 
          language: selectedLanguage 
        });
      });
    });
  }
  
  // Apply language direction based on selected language
  function applyLanguageDirection(language) {
    const htmlElement = document.documentElement;
    
    // Set RTL for Arabic
    if (language === 'ar') {
      htmlElement.setAttribute('dir', 'rtl');
      htmlElement.setAttribute('lang', language);
    } else {
      htmlElement.setAttribute('dir', 'ltr');
      htmlElement.setAttribute('lang', language);
    }
  }
  
  function updateTranslations(language) {
    // Update all elements with data-i18n attribute
    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach((element) => {
      const key = element.getAttribute('data-i18n');
      const translation = chrome.i18n.getMessage(key);
      if (translation) {
        element.textContent = translation;
      }
    });
  }
});
