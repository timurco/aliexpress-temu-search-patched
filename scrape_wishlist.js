// Paste this in Chrome DevTools console on AliExpress wishlist page
// It will scroll through all items, collect them, and copy to clipboard

(async () => {
  const items = [];
  const seen = new Set();
  let lastCount = 0;
  let noNewItemsCount = 0;

  // Scroll and collect
  while (noNewItemsCount < 3) {
    // Collect visible items
    document.querySelectorAll('[class*="wish-card"], [class*="product-card"], .wish-list-item, [class*="wishlist-item"], [ae_button_type="wish_product_click"]').forEach(card => {
      const link = card.querySelector('a[href*="/item/"]');
      const img = card.querySelector('img');
      const title = card.querySelector('[class*="title"], [class*="name"]');
      const price = card.querySelector('[class*="price"]');

      if (link) {
        const url = link.href.split('?')[0];
        if (!seen.has(url)) {
          seen.add(url);
          items.push({
            title: title?.textContent?.trim() || '',
            img: img?.src || '',
            url: url,
            price: price?.textContent?.trim() || '',
          });
        }
      }
    });

    // Also try generic approach
    document.querySelectorAll('a[href*="/item/"]').forEach(link => {
      const url = link.href.split('?')[0];
      if (!seen.has(url) && url.includes('aliexpress.com/item/')) {
        seen.add(url);
        const card = link.closest('div[class]');
        const img = card?.querySelector('img') || link.querySelector('img');
        const title = card?.querySelector('[class*="title"], [class*="name"]');
        const price = card?.querySelector('[class*="price"]');
        items.push({
          title: title?.textContent?.trim() || link.textContent?.trim()?.substring(0, 100) || '',
          img: img?.src || '',
          url: url,
          price: price?.textContent?.trim() || '',
        });
      }
    });

    if (items.length === lastCount) {
      noNewItemsCount++;
    } else {
      noNewItemsCount = 0;
      lastCount = items.length;
    }

    console.log(`Found ${items.length} items, scrolling...`);
    window.scrollBy(0, 800);
    await new Promise(r => setTimeout(r, 1500));
  }

  // Copy to clipboard
  const json = JSON.stringify(items, null, 2);
  await navigator.clipboard.writeText(json);
  console.log(`Done! ${items.length} items copied to clipboard. Paste into a file.`);
  alert(`${items.length} items copied to clipboard!\n\nPaste into a file with Cmd+V`);
})();
