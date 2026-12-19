"""Validate and summarize hand-reviewed evidence without equating claims to tests."""
import csv
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/research"
FEATURES = set("PBSRTIUMF")
GROUPS = {"D", "C", "P"}
SOURCES = {"OPERATOR", "STORE", "PUBLIC", "REGULATOR"}

def main():
    rows = []
    for filename in ("global-competitor-evidence.tsv", "global-store-followup.tsv"):
        with (DATA / filename).open(encoding="utf-8", newline="") as stream:
            rows.extend(csv.DictReader(stream, delimiter="\t"))
    ids = set()
    app_ids = set()
    for row in rows:
        assert row["id"] not in ids, row["id"]
        ids.add(row["id"])
        assert row["group"] in GROUPS and row["source_type"] in SOURCES, row
        assert set(row["explicit_features"].split(",")) <= FEATURES, row
        assert urlparse(row["url"]).scheme == "https" and urlparse(row["url"]).netloc, row
        assert row["observed_claim"] and row["aljja_test"], row
        app = re.search(r"apps\.apple\.com/.*?id(\d+)", row["url"])
        if app:
            assert app[1] not in app_ids, app[1]
            app_ids.add(app[1])
    markets = {m for row in rows for m in row["market"].split(",") if m not in {"GLOBAL", "UNSPECIFIED"}}
    result = {
        "evidence_rows": len(rows),
        "named_markets": len(markets),
        "groups": dict(sorted(Counter(row["group"] for row in rows).items())),
        "source_types": dict(sorted(Counter(row["source_type"] for row in rows).items())),
        "explicit_feature_mentions": dict(sorted(Counter(
            f for row in rows for f in row["explicit_features"].split(",")).items())),
        "direct_basket_with_route_or_cost": [
            row["service"] for row in rows
            if row["group"] == "D" and {"B", "R"} <= set(row["explicit_features"].split(","))
        ],
    }
    (DATA / "global-evidence-summary.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps(result, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
