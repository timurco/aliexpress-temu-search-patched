#!/usr/bin/env python3
"""
Search Temu equivalents using AliExpress product images via SerpAPI Google Lens.
No browser needed - uses image URLs directly from wishlist JSON.
"""

import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path


API_KEY_URL = "https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec"
SERPAPI_URL = "https://serpapi.com/search.json"


def fetch_api_key():
    req = urllib.request.Request(API_KEY_URL)
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read())
    if data.get("status") == "success" and data.get("key"):
        return data["key"]
    raise RuntimeError(f"Failed to fetch API key: {data}")


def search_image(api_key, image_url, lang="en"):
    """Search via SerpAPI Google Lens, return temu and aliexpress matches."""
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

    temu = []
    ali = []
    other = []

    for match in data.get("visual_matches", []):
        link = match.get("link", "")
        price_raw = match.get("price", {})
        price = price_raw.get("extracted_value") or price_raw.get("value", "") if isinstance(price_raw, dict) else price_raw

        entry = {
            "title": match.get("title", ""),
            "link": link,
            "price": price,
            "thumbnail": match.get("thumbnail", ""),
            "source": match.get("source", ""),
        }

        if "temu.com" in link:
            temu.append(entry)
        elif "aliexpress.com" in link:
            ali.append(entry)
        else:
            other.append(entry)

    return temu, ali, other


def main():
    import argparse
    parser = argparse.ArgumentParser(description="Find Temu matches by image")
    parser.add_argument("json_file", help="Wishlist JSON (with image URLs)")
    parser.add_argument("--limit", "-l", type=int, default=0, help="Limit products")
    parser.add_argument("--output", "-o", default="temu_image_results.json", help="Output file")
    parser.add_argument("--delay", "-d", type=float, default=2.0, help="Delay between API calls (seconds)")
    args = parser.parse_args()

    with open(args.json_file) as f:
        data = json.load(f)

    items = data.get("items", data) if isinstance(data, dict) else data
    if args.limit:
        items = items[:args.limit]

    print(f"Processing {len(items)} items")
    print("Fetching SerpAPI key...")
    api_key = fetch_api_key()
    print("Got key\n")

    results = []

    for i, item in enumerate(items):
        title = item.get("title", "???")[:60]
        image = item.get("image", "")
        print(f"[{i+1}/{len(items)}] {title}...")

        if not image:
            print("  No image, skipping")
            results.append({**item, "status": "no_image", "temu_matches": []})
            continue

        try:
            temu, ali, other = search_image(api_key, image)
            status = "found" if temu else "no_temu_match"
            print(f"  Temu: {len(temu)}, AliExpress: {len(ali)}, Other: {len(other)}")

            results.append({
                **item,
                "status": status,
                "temu_matches": temu,
                "ali_matches": ali[:3],
            })
        except Exception as e:
            print(f"  ERROR: {e}")
            results.append({**item, "status": "error", "error": str(e), "temu_matches": []})

        time.sleep(args.delay)

    # Save
    out = Path(args.output)
    with open(out, "w") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    # Summary
    found = [r for r in results if r.get("temu_matches")]
    print(f"\n{'='*60}")
    print(f"RESULTS: {len(found)}/{len(results)} have Temu matches")
    print(f"Saved to: {out}\n")

    if found:
        for r in found:
            print(f"  {r['title'][:55]}...")
            print(f"  AliExpress: {r['url']}")
            for t in r["temu_matches"][:3]:
                p = f" ${t['price']}" if t.get('price') else ""
                print(f"    -> {t['title'][:50]}{p}")
                print(f"       {t['link']}")
            print()


if __name__ == "__main__":
    main()
