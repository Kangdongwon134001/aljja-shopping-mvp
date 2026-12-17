"""Build a small, attributed catalog from the public KCA CSV.

Use --input for a local copy. Failed validation never replaces the last good file.
"""
import argparse
import csv
import hashlib
import http.cookiejar
import io
import json
import re
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = "https://www.data.go.kr/data/15083256/fileData.do"
BASE = "https://www.data.go.kr"
OUTPUT = ROOT / "public/data/catalog.json"


def download():
    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
    )
    page = opener.open(PAGE, timeout=40).read().decode("utf-8")
    match = re.search(r"fn_fileDataDown\('15083256',\s*'([^']+)',\s*'[^']*',\s*'(\d+)'", page)
    if not match:
        raise RuntimeError("공개 파일 식별자를 찾지 못했습니다.")
    form = urllib.parse.urlencode({
        "publicDataPk": "15083256", "publicDataDetailPk": match[1],
        "atchFileId": "", "fileDetailSn": match[2], "publicDataTyCode": "PR0051",
    }).encode()
    req = urllib.request.Request(BASE + "/tcs/dss/selectFileDataDownload.do", data=form,
        headers={"Referer": PAGE, "X-Requested-With": "XMLHttpRequest"})
    info = json.load(opener.open(req, timeout=40))
    if not info.get("status") or not re.fullmatch(r"FILE_\d+", info.get("atchFileId", "")):
        raise RuntimeError("공개 파일 다운로드를 확인하지 못했습니다.")
    url = BASE + "/cmm/cmm/fileDownload.do?" + urllib.parse.urlencode({
        "atchFileId": info["atchFileId"], "fileDetailSn": info["fileDetailSn"],
    })
    raw = opener.open(url, timeout=90).read(64_000_001)
    if len(raw) > 64_000_000:
        raise RuntimeError("공개 파일 크기 제한 초과")
    return raw


def clean(text):
    return unicodedata.normalize("NFC", (text or "").strip())


def category(name):
    for label, pattern in [
        ("유제품", r"우유|치즈|요거트|버터|요구르트|생크림"),
        ("쌀·즉석밥", r"햇반|쌀|잡곡|즉석밥"),
        ("면·간편식", r"라면|국수|면\(|곰탕|육개장|컵반|만두|카레|짜장"),
        ("음료", r"주스|음료|커피|탄산|생수|콜라|사이다|차\("),
        ("조미료", r"식용유|간장|고추장|된장|설탕|소금|참기름|식초|소스"),
        ("간식", r"과자|초콜릿|비스킷|스낵|쿠키|아몬드|젤리"),
        ("생활용품", r"세제|치약|칫솔|휴지|샴푸|비누|화장지|섬유유연제"),
    ]:
        if re.search(pattern, name):
            return label
    return "기타"


def build(raw):
    stores = json.loads((ROOT / "config/stores.json").read_text(encoding="utf-8"))
    lookup = {clean(store["sourceName"]): store["id"] for store in stores}
    for encoding in ("utf-8-sig", "cp949"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            pass
    else:
        raise ValueError("지원하지 않는 인코딩")
    reader = csv.DictReader(io.StringIO(text))
    required = {"상품명", "조사일", "판매가격", "판매업소", "제조사", "세일여부", "원플러스원"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("CSV 항목이 변경되었습니다.")
    rows = list(reader)
    dates = [clean(row["조사일"]) for row in rows if re.fullmatch(r"\d{4}-\d{2}-\d{2}", clean(row["조사일"]))]
    if len(rows) < 1000 or not dates:
        raise ValueError("가격 자료가 비정상적입니다.")
    latest = max(dates)
    grouped = defaultdict(lambda: defaultdict(list))
    for row in rows:
        store = lookup.get(clean(row["판매업소"]))
        name, maker = clean(row["상품명"]), clean(row["제조사"])
        price = clean(row["판매가격"]).replace(",", "")
        if (not store or not name or not maker or clean(row["조사일"]) != latest
                or not re.fullmatch(r"\d+", price) or not 0 < int(price) < 10_000_000):
            continue
        sale, one = clean(row["세일여부"]).upper(), clean(row["원플러스원"]).upper()
        grouped[(name, maker)][store].append({
            "price": int(price), "date": latest, "sale": sale, "onePlusOne": one,
            "comparable": sale in ("", "N", "0") and one in ("", "N", "0"),
        })
    products = []
    for (name, maker), by_store in grouped.items():
        prices = {}
        for store, records in by_store.items():
            unique = {json.dumps(record, sort_keys=True) for record in records}
            if len(unique) == 1:
                prices[store] = records[0]
        if not prices:
            continue
        identifier = hashlib.sha256((name + "\0" + maker).encode()).hexdigest()[:20]
        products.append({"id": identifier, "name": name, "maker": maker,
                         "category": category(name), "prices": prices})
    products.sort(key=lambda item: item["name"])
    priced_ids = {store_id for product in products for store_id in product["prices"]}
    active_stores = [store for store in stores if store["id"] in priced_ids]
    # A single missing branch should not prevent the other branches from updating.
    # A large drop can indicate a changed or incomplete upstream file.
    if len(products) < 30 or len(active_stores) < max(2, len(stores) // 2):
        raise ValueError("매장별 가격 자료가 부족해 갱신을 중지합니다.")
    return {
        "schemaVersion": 1, "source": {"name": "한국소비자원 참가격", "url": PAGE,
        "sha256": hashlib.sha256(raw).hexdigest()}, "observedDate": latest,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "stores": active_stores, "products": products,
        "unavailableStoreIds": [store["id"] for store in stores if store["id"] not in priced_ids],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path)
    parser.add_argument("--dry-run", action="store_true", help="검증만 하고 파일은 바꾸지 않습니다.")
    args = parser.parse_args()
    raw = args.input.read_bytes() if args.input else download()
    result = build(raw)
    if args.dry_run:
        print(f"{result['observedDate']} · {len(result['products'])} products · validation only")
        return
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(OUTPUT)
    print(f"{result['observedDate']} · {len(result['products'])} products · {OUTPUT}")


if __name__ == "__main__":
    main()
