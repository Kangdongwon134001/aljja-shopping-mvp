"""Check the supplemental Google Play discovery and review records."""
import csv
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, urlparse

DATA = Path(__file__).resolve().parents[1] / "docs/research"


def read_rows(name, delimiter=","):
    with (DATA / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter=delimiter))


def main():
    queries = read_rows("global-android-search-log.csv")
    candidates = read_rows("global-android-candidates.csv")
    reviewed = read_rows("global-android-reviewed.tsv", "\t")
    batches = {row["batch"] for row in queries}
    packages = {row["package_id"]: row for row in candidates}
    assert len(packages) == len(candidates)
    assert len({row["id"] for row in reviewed}) == len(reviewed)
    assert len({row["url"] for row in reviewed}) == len(reviewed)
    for package, row in packages.items():
        assert re.fullmatch(r"[A-Za-z0-9_.]+", package), package
        assert set(row["query_batches"].split(",")) <= batches, package
        assert row["about_page_read"] in {"true", "false"}, package
    for row in reviewed:
        url = urlparse(row["url"])
        assert url.scheme == "https" and url.netloc == "play.google.com", row["id"]
        package = parse_qs(url.query)["id"][0]
        assert package in packages and packages[package]["about_page_read"] == "true", package
        assert row["group"] in {"D", "C", "P"}, row["id"]
        assert row["source_type"] in {"STORE", "PUBLIC"}, row["id"]
        assert set(row["explicit_features"].split(",")) <= set("PBSRTIUMF"), row["id"]
        assert row["observed_claim"] and row["aljja_test"], row["id"]
    print(json.dumps({
        "queries": len(queries),
        "languages": len({row["language"] for row in queries}),
        "candidate_packages": len(packages),
        "descriptions_read": sum(row["about_page_read"] == "true" for row in candidates),
        "reviewed_records": len(reviewed),
        "reviewed_groups": dict(sorted(Counter(row["group"] for row in reviewed).items())),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
