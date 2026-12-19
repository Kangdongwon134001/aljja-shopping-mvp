"""Record release dates for Apple listing evidence. A date alone cannot prove a feature."""
import csv
import json
import re
import time
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

DATA = Path(__file__).resolve().parents[1] / "docs/research"
REFERENCE = "2026-12-06"

def main():
    groups = defaultdict(list)
    for filename in ("global-competitor-evidence.tsv", "global-store-followup.tsv"):
        with (DATA / filename).open(encoding="utf8", newline="") as stream:
            for row in csv.DictReader(stream, delimiter="\t"):
                match = re.search(r"apps\.apple\.com/([a-z]{2})/.*?id(\d+)", row["url"])
                if match:
                    groups[match[1]].append((row["id"], match[2]))
    results = []
    for country, entries in groups.items():
        for start in range(0, len(entries), 20):
            batch = entries[start:start + 20]
            url = "https://itunes.apple.com/lookup?" + urlencode({
                "country": country, "id": ",".join(id for _, id in batch)})
            try:
                with urlopen(url, timeout=20) as response:
                    payload = json.load(response)
                found = {str(a["trackId"]): a for a in payload["results"] if "trackId" in a}
                status = "ok"
            except Exception:
                found, status = {}, "request_failed"
            for evidence_id, app_id in batch:
                app = found.get(app_id, {})
                first = (app.get("releaseDate") or "")[:10]
                latest = (app.get("currentVersionReleaseDate") or "")[:10]
                classification = ("unconfirmed" if not first or not latest else
                    "released_after_reference" if first > REFERENCE else
                    "version_after_reference" if latest > REFERENCE else "version_within_reference")
                results.append([evidence_id, app_id, country, app.get("trackName", ""),
                                first, latest, classification, status])
            time.sleep(3.3)
    with (DATA / "global-store-version-audit.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["evidence_id", "app_id", "storefront", "listing_name",
                         "first_release", "current_version_date", "date_status", "request_status"])
        writer.writerows(results)
    print(f"Audited {len(results)} Apple listings")

if __name__ == "__main__":
    main()
