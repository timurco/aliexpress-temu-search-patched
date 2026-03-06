# AliExpress Image Search Chrome Extension

This Chrome extension allows users to search for products on AliExpress by right-clicking on any image on the web. It uses Google Lens API via SerpAPI to find similar products.

## Features

- Right-click on any image on the web and select "Search in AliExpress"
- View similar products from AliExpress
- See additional similar items found by Google Lens
- Direct links to product pages
- Secure API key management via Google Sheets
- Arabic language interface

## Installation

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" by toggling the switch in the top right corner
4. Click "Load unpacked" and select the folder containing this extension
5. The extension should now be installed and ready to use

## Usage

1. Find an image of a product you like on any website
2. Right-click on the image
3. Select "Search in AliExpress" from the context menu
4. Wait for the search results to appear in a new tab

## API Key Management

This extension now uses Google Sheets for secure API key management. This approach keeps your API keys secure and allows for easy updates without modifying the extension code.

### Setting Up Google Sheets API Key Management

1. Follow the detailed instructions in `server/README.md` to set up your Google Sheets API key management system
2. Update the `API_KEY_SHEETS_URL` in `background.js` with your Google Apps Script web app URL
3. The extension will automatically fetch the API key from your Google Sheet

### Fallback Mechanism

The extension includes a robust fallback mechanism:
- First tries to fetch the API key from Google Sheets
- If that fails, uses a locally cached key (if available)
- As a last resort, uses a built-in fallback key

## Technical Details

This extension uses:
- Chrome Extension Manifest V3
- SerpAPI's Google Lens API
- Google Sheets API for key management
- Chrome Context Menus API
- Chrome Storage API
- Background service worker for API requests

### CORS Handling

The extension uses a background service worker to handle API requests to SerpAPI, which avoids Cross-Origin Resource Sharing (CORS) issues. The background script has the necessary permissions to make requests to external APIs, while content scripts and extension pages do not. This architecture ensures that the extension can properly fetch data from SerpAPI without being blocked by CORS policies.

## Requirements

- Google Chrome browser
- Internet connection
- SerpAPI key (configured via Google Sheets or using the included fallback)
- Google account (for setting up the Google Sheets API key management)

## Note

The placeholder icons and no-image.png files need to be replaced with actual images before distribution.

## Troubleshooting

If you encounter any issues with the extension:

1. Check the browser console for error messages
2. Ensure that your Google Sheets API is properly set up and accessible
3. Verify that you have a stable internet connection
4. Make sure the image URL is accessible and not protected by CORS policies
5. Check if the API key in your Google Sheet is valid and has not expired

## License

This project is for educational purposes only.
