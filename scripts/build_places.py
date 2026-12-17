"""Build the location-only grocery snapshot from the public SEMAS regional ZIP.

Download the public file at https://www.data.go.kr/data/15083033/fileData.do
and run: python scripts/build_places.py path/to/commercial.zip
Prices are never inferred from these records.
"""
import argparse
import csv
import io
import json
import math
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOUNDS = (37.34, 126.68, 37.54, 126.94)
CATEGORIES = {"슈퍼마켓", "편의점", "대형마트", "할인점"}
SOURCE = "https://www.data.go.kr/data/15083033/fileData.do"
GROCERY_NAME = re.compile(r"마트|마켓|슈퍼|수퍼|식자재|하나로|농협|생협|코스트코|킴스클럽|할인점", re.I)
SPECIALTY = re.compile(r"아이스크림|빌리어드|충전소|가구|의류|골프|낚시|공구|부동산|세탁|자동차|인테리어", re.I)


def display_name(name, branch):
    name = re.sub(r"\(주\)|㈜|주식회사", "", name).strip()
    name = re.sub(r"^롯데쇼핑(?=롯데슈퍼)", "", name)
    name = re.sub(r"^지에스리테일(?=GS)", "", name, flags=re.I)
    name = re.sub(r"롯데슈퍼주(?=\s|$)", "롯데슈퍼", name)
    if branch and re.sub(r"\s+", "", branch) not in re.sub(r"\s+", "", name):
        name += " " + branch
    return name.strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("zip", type=Path)
    parser.add_argument("--source-month", default="2026-09")
    args = parser.parse_args()
    priced = json.loads((ROOT / "config/stores.json").read_text(encoding="utf-8"))
    priced_ids = {s.get("businessId") for s in priced if s.get("businessId")}
    south, west, north, east = BOUNDS
    records = {}
    with zipfile.ZipFile(args.zip) as archive:
        for filename in archive.namelist():
            if not any("_" + region + "_" in filename for region in ("경기", "서울", "인천")):
                continue
            with io.TextIOWrapper(archive.open(filename), encoding="utf-8-sig", newline="") as stream:
                for row in csv.DictReader(stream):
                    category = row.get("상권업종소분류명", "")
                    identifier = row.get("상가업소번호", "")
                    if row.get("상권업종대분류코드") != "G2" or category not in CATEGORIES or not identifier or identifier in priced_ids:
                        continue
                    try:
                        lat, lng = float(row["위도"]), float(row["경도"])
                    except (ValueError, TypeError):
                        continue
                    if not (math.isfinite(lat) and math.isfinite(lng) and south <= lat <= north and west <= lng <= east):
                        continue
                    name = display_name(row["상호명"], row["지점명"])
                    address = row["도로명주소"] or row["지번주소"]
                    if not name or not address:
                        continue
                    # The source's supermarket category also contains unrelated businesses.
                    if category != "편의점" and (not GROCERY_NAME.search(name) or SPECIALTY.search(name)):
                        continue
                    # An older location record can share a site with a priced store.
                    if any(abs(s["lat"] - lat) < 0.0002 and abs(s["lng"] - lng) < 0.0002 for s in priced):
                        continue
                    records[identifier] = {"id": "sb-" + identifier, "name": name, "address": address,
                                           "lat": lat, "lng": lng, "category": category}
    if len(records) < 100:
        raise ValueError("상가 위치 자료가 예상보다 적습니다. 기존 파일을 유지합니다.")
    result = {"schemaVersion": 1, "source": SOURCE, "sourceMonth": args.source_month,
              "bounds": BOUNDS, "places": sorted(records.values(), key=lambda p: p["id"])}
    output = ROOT / "public/data/places.json"
    temp = output.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(output)
    print(f"{len(records)} location-only stores · {output.stat().st_size} bytes")


if __name__ == "__main__":
    main()
