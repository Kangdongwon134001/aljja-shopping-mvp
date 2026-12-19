"""Recheck listing identity and version dates. Feature claims require manual review."""
import csv
import json
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "docs/research/global-store-followup-metadata.csv"
OUTPUT = ROOT / ".local/global-research/store-followup-check.csv"

def main():
    with BASE.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    groups = defaultdict(list)
    for row in rows:
        groups[row["storefront"]].append(row)
    results = []
    for country, entries in groups.items():
        for start in range(0, len(entries), 20):
            batch = entries[start:start + 20]
            url = "https://itunes.apple.com/lookup?" + urlencode({
                "id": ",".join(r["app_id"] for r in batch), "country": country})
            try:
                with urlopen(url, timeout=20) as response:
                    payload = json.load(response)
                found = {str(app["trackId"]): app for app in payload["results"] if "trackId" in app}
                status = "ok"
            except Exception:
                found, status = {}, "request_failed"
            for row in batch:
                app = found.get(row["app_id"], {})
                results.append({
                    "evidence_id": row["evidence_id"], "app_id": row["app_id"],
                    "status": ("not_found" if status == "ok" else status) if not app else
                              ("same_name" if app.get("trackName") == row["listing_name"] else "name_changed"),
                    "current_name": app.get("trackName", ""), "current_seller": app.get("sellerName", ""),
                    "version_date": (app.get("currentVersionReleaseDate") or "")[:10],
                    "checked_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                })
            time.sleep(3.3)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=results[0].keys())
        writer.writeheader()
        writer.writerows(results)
    print(f"Checked {len(results)} listings: {OUTPUT}")

if __name__ == "__main__":
    main()
