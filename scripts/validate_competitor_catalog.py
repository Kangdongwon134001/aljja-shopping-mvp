"""Check the curated catalog's structure and source identifiers without network calls."""
import csv
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
with (ROOT / "docs/research/competitor-catalog.csv").open(encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))
assert len(rows) >= 100
assert [int(r["번호"]) for r in rows] == list(range(1, len(rows) + 1))
assert set(r["유형"] for r in rows) == {"판매처 가격 비교", "개인 가격 기록", "전단·혜택", "가격 계산·계획"}
ids, sellers = set(), set()
for r in rows:
    url = urlsplit(r["근거_URL"])
    match = re.search(r"/id(\d+)$", url.path)
    assert url.scheme == "https" and url.netloc == "apps.apple.com" and match, r["서비스"]
    assert match.group(1) not in ids, r["서비스"]
    ids.add(match.group(1))
    seller = re.sub(r"\W+", "", r["판매자_표기"].casefold())
    assert seller and seller not in sellers, r["서비스"]
    sellers.add(seller)
    assert r["공개_기능_요약"] and r["알짜_검증_질문"] and r["확인_범위"]
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["표시된_버전_갱신일"])
print(len(rows), "listings", dict(Counter(r["유형"] for r in rows)))
