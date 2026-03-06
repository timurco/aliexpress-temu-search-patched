#!/usr/bin/env python3
"""
AliExpress -> Temu product finder.
Connects to MCP Playwright browser (bypasses captcha),
scrapes product images, searches via SerpAPI Google Lens,
finds matching Temu products.
"""

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("pip3 install playwright && python3 -m playwright install chromium")
    sys.exit(1)


API_KEY_URL = "https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec"
SERPAPI_URL = "https://serpapi.com/search.json"


def fetch_api_key():
    """Fetch SerpAPI key from Google Sheets endpoint."""
    req = urllib.request.Request(API_KEY_URL)
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read())
    if data.get("status") == "success" and data.get("key"):
        return data["key"]
    raise RuntimeError(f"Failed to fetch API key: {data}")


def find_cdp_port():
    """Find CDP port of running MCP Playwright browser."""
    import subprocess
    result = subprocess.run(
        ["ps", "aux"], capture_output=True, text=True
    )
    for line in result.stdout.splitlines():
        if "playwright" in line.lower() or "mcp-chrome" in line.lower():
            match = re.search(r'--remote-debugging-port=(\d+)', line)
            if match:
                return int(match.group(1))
    return None


def scrape_product_image(page, url):
    """Visit AliExpress product page and extract main product image URL."""
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=20000)
        page.wait_for_timeout(3000)

        # Use JS to find the largest product image
        result = page.evaluate("""() => {
            const imgs = document.querySelectorAll('img');
            let best = null;
            let bestArea = 0;
            for (const img of imgs) {
                const src = img.src || '';
                if (src.includes('alicdn.com') && src.includes('/kf/')) {
                    const w = img.naturalWidth || img.width || 0;
                    const h = img.naturalHeight || img.height || 0;
                    const area = w * h;
                    if (area > bestArea) {
                        bestArea = area;
                        best = src;
                    }
                }
            }
            return best;
        }""")

        if result:
            # Clean URL: remove size suffix to get full image
            clean = re.sub(r'_\d+x\d+\.jpg', '.jpg', result)
            if clean.startswith("//"):
                clean = "https:" + clean
            return clean

        return None
    except Exception as e:
        print(f"  Error scraping {url}: {e}")
        return None


def search_image_on_temu(api_key, image_url, lang="en"):
    """Search for image via SerpAPI Google Lens, filter Temu results."""
    params = urllib.parse.urlencode({
        "engine": "google_lens",
        "url": image_url,
        "api_key": api_key,
        "hl": lang,
    })
    url = f"{SERPAPI_URL}?{params}"

    req = urllib.request.Request(url)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read())

    temu_results = []
    ali_results = []

    for match in data.get("visual_matches", []):
        link = match.get("link", "")
        price_raw = match.get("price", {})
        if isinstance(price_raw, dict):
            price = price_raw.get("extracted_value") or price_raw.get("value", "")
        else:
            price = price_raw

        entry = {
            "title": match.get("title", ""),
            "link": link,
            "price": price,
            "thumbnail": match.get("thumbnail", ""),
        }

        if "temu.com" in link:
            temu_results.append(entry)
        elif "aliexpress.com" in link or "ae.com" in link:
            ali_results.append(entry)

    return temu_results, ali_results


def main():
    import argparse
    parser = argparse.ArgumentParser(description="Find Temu equivalents for AliExpress products")
    parser.add_argument("json_file", help="Path to JSON file with AliExpress products")
    parser.add_argument("--category", "-c", help="Process only this category")
    parser.add_argument("--limit", "-l", type=int, default=0, help="Limit number of products")
    parser.add_argument("--output", "-o", default="temu_results.json", help="Output JSON file")
    parser.add_argument("--cdp-port", type=int, default=0, help="CDP port (auto-detect if 0)")
    parser.add_argument("--headless", action="store_true", help="Launch own headless browser instead of CDP")
    args = parser.parse_args()

    # Load products
    with open(args.json_file) as f:
        data = json.load(f)

    products = []
    for category, items in data.items():
        if args.category and category != args.category:
            continue
        for item in items:
            products.append({**item, "category": category})

    if args.limit:
        products = products[:args.limit]

    print(f"Loaded {len(products)} products")

    # Get API key
    print("Fetching SerpAPI key...")
    api_key = fetch_api_key()
    print("Got API key")

    results = []

    with sync_playwright() as p:
        if args.headless:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
            )
            page = context.new_page()
            own_browser = True
        else:
            # Connect to MCP Playwright browser via CDP
            cdp_port = args.cdp_port or find_cdp_port()
            if not cdp_port:
                print("ERROR: No MCP Playwright browser found. Start it or use --headless")
                sys.exit(1)
            print(f"Connecting to browser on CDP port {cdp_port}...")
            browser = p.chromium.connect_over_cdp(f"http://localhost:{cdp_port}")
            context = browser.contexts[0] if browser.contexts else browser.new_context()
            page = context.new_page()
            own_browser = False

        for i, product in enumerate(products):
            print(f"\n[{i+1}/{len(products)}] {product['title'][:60]}...")
            print(f"  Category: {product['category']}")
            print(f"  URL: {product['url']}")

            # Step 1: Scrape image
            print("  Scraping product image...")
            image_url = scrape_product_image(page, product["url"])

            if not image_url:
                print("  No image found, skipping")
                results.append({**product, "status": "no_image", "temu_matches": []})
                continue

            print(f"  Image: {image_url[:80]}...")

            # Step 2: Search via SerpAPI
            print("  Searching on SerpAPI...")
            try:
                temu_matches, ali_matches = search_image_on_temu(api_key, image_url)
                print(f"  Found {len(temu_matches)} Temu, {len(ali_matches)} AliExpress matches")

                results.append({
                    **product,
                    "status": "found" if temu_matches else "no_temu_match",
                    "scraped_image": image_url,
                    "temu_matches": temu_matches,
                    "ali_matches": ali_matches,
                })
            except Exception as e:
                print(f"  SerpAPI error: {e}")
                results.append({
                    **product,
                    "status": "serpapi_error",
                    "error": str(e),
                    "temu_matches": [],
                })

            # Rate limit
            time.sleep(2)

        if own_browser:
            browser.close()

    # Save results
    output_path = Path(args.output)
    with open(output_path, "w") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    # Summary
    found = [r for r in results if r["temu_matches"]]
    print(f"\n{'='*60}")
    print(f"RESULTS: {len(found)}/{len(results)} products have Temu matches")
    print(f"Output saved to: {output_path}")

    if found:
        print(f"\nTemu matches:")
        for r in found:
            print(f"\n  [{r['category']}] {r['title'][:50]}...")
            print(f"  AliExpress: {r['url']}")
            for t in r["temu_matches"][:3]:
                price_str = f" ({t['price']})" if t.get('price') else ""
                print(f"    -> {t['title'][:50]}...{price_str}")
                print(f"       {t['link']}")


if __name__ == "__main__":
    main()
