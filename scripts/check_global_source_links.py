"""Check public link reachability. HTTP success does not verify product claims."""
import csv
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parents[1] / "docs/research"

def check(row):
    url = row["url"]
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    try:
        request = Request(url, headers={"User-Agent": "AljjaResearch/1.0 public link audit"})
        with urlopen(request, timeout=12) as response:
            status, target = str(response.status), response.url
    except HTTPError as error:
        status, target = str(error.code), error.url
    except (URLError, TimeoutError, OSError) as error:
        status, target = "UNCONFIRMED", str(error)[:160]
    time.sleep(.3)
    return [row["id"], url, status, target, stamp]

if __name__ == "__main__":
    rows = []
    for filename in ("global-competitor-evidence.tsv", "global-store-followup.tsv"):
        with (DATA / filename).open(encoding="utf8", newline="") as stream:
            rows.extend(csv.DictReader(stream, delimiter="\t"))
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check, rows))
    with (DATA / "global-source-link-check.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["id", "url", "http_status", "redirect_or_error", "checked_utc"])
        writer.writerows(results)
    print(f"Checked {len(results)} public links")
