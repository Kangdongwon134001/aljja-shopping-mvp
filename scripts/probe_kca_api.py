"""Inspect official KCA survey prices without changing the public catalog."""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timezone
from pathlib import Path

BASE = "https://apis.data.go.kr/B551919/ProductPriceInfoService/"
SOURCE = "https://www.data.go.kr/data/15158701/openapi.do"
MAX_BYTES = 24_000_000


class ProbeError(Exception):
    """A safe message that never contains the request URL or service key."""


def tag_name(tag):
    return tag.rsplit("}", 1)[-1]


def parse_response(raw, required):
    if len(raw) > MAX_BYTES:
        raise ProbeError("API 응답이 허용 크기를 넘었습니다.")
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        raise ProbeError("API 응답이 올바른 XML이 아닙니다.") from None
    codes = [(node.text or "").strip() for node in root.iter()
             if tag_name(node.tag) in ("resultCode", "returnReasonCode")]
    if not codes or any(code not in ("0", "00") for code in codes):
        raise ProbeError("API 인증·권한·호출 한도 또는 응답 상태를 확인하세요.")
    rows = []
    for node in root.iter():
        children = {tag_name(child.tag): (child.text or "").strip()
                    for child in node if len(child) == 0}
        if required.issubset(children):
            rows.append(children)
    return rows


def fetch(endpoint, params, key, required):
    query = urllib.parse.urlencode({**params, "ServiceKey" if endpoint.endswith(".do") else "serviceKey": key})
    request = urllib.request.Request(BASE + endpoint + "?" + query,
                                     headers={"Accept": "application/xml"})
    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                raw = response.read(MAX_BYTES + 1)
            break
        except urllib.error.HTTPError as error:
            if attempt == 0 and error.code in (429, 500, 502, 503, 504):
                time.sleep(2)
                continue
            raise ProbeError("API 호출에 실패했습니다. 키, 승인 상태, 한도와 네트워크를 확인하세요.") from None
        except (urllib.error.URLError, OSError, ValueError):
            raise ProbeError("API 호출에 실패했습니다. 키, 승인 상태, 한도와 네트워크를 확인하세요.") from None
    return parse_response(raw, required)


def survey_day(value):
    try:
        day = date.fromisoformat(value)
    except ValueError:
        raise argparse.ArgumentTypeError("날짜는 YYYY-MM-DD 형식이어야 합니다.") from None
    if day.weekday() != 4:
        raise argparse.ArgumentTypeError("참가격 조사일은 금요일로 안내됩니다.")
    return day


def normalize_prices(rows, stores, products, day):
    candidates = {}
    conflicts = set()
    rejected = 0
    for row in rows:
        raw_day = row.get("goodInspectDay", "").replace("-", "")
        store_id, product_id = row.get("entpId", ""), row.get("goodId", "")
        price = row.get("goodPrice", "").replace(",", "")
        if (raw_day != day.strftime("%Y%m%d") or store_id not in stores or
                product_id not in products or not re.fullmatch(r"\d+", price) or
                not 0 < int(price) < 10_000_000):
            rejected += 1
            continue
        record = {
            "storeId": store_id, "storeName": stores[store_id].get("entpName", ""),
            "roadAddress": stores[store_id].get("roadAddrBasic", ""),
            "roadAddressDetail": stores[store_id].get("roadAddrDetail", ""),
            "productId": product_id, "productName": products[product_id].get("goodName", ""),
            "surveyDate": day.isoformat(), "priceKRW": int(price),
            "discount": row.get("goodDcYn", ""), "onePlusOne": row.get("plusoneYn", ""),
            "discountStart": row.get("goodDcStartDay", ""), "discountEnd": row.get("goodDcEndDay", ""),
        }
        pair = (store_id, product_id)
        if pair in candidates:
            rejected += 1
            if candidates[pair] != record:
                conflicts.add(pair)
        else:
            candidates[pair] = record
    rejected += len(conflicts)
    return [r for pair, r in candidates.items() if pair not in conflicts], rejected


def index_rows(rows, key):
    index = {}
    for row in rows:
        value = row.get(key, "")
        if not value or (value in index and index[value] != row):
            raise ProbeError("중복되거나 누락된 식별자가 있습니다.")
        index[value] = row
    return index


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list-stores", action="store_true", help="공개 API의 판매점 식별자 확인")
    parser.add_argument("--contains", default="", help="판매점명 또는 주소 검색어")
    parser.add_argument("--store-id", action="append", default=[], help="조회할 API 판매점 ID, 반복 가능")
    parser.add_argument("--date", type=survey_day, help="조사일 금요일 YYYY-MM-DD")
    parser.add_argument("--output", type=Path, help="검토용 JSON 경로, 공개 카탈로그는 변경하지 않음")
    args = parser.parse_args()
    key = os.environ.get("KCA_PRICE_API_KEY", "").strip()
    if not key:
        parser.exit(2, "KCA_PRICE_API_KEY 환경 변수가 필요합니다. 키를 코드에 넣지 마세요.\n")
    if not args.list_stores and (not args.date or not args.store_id or len(set(args.store_id)) > 20):
        parser.error("--date와 1~20개의 --store-id가 필요합니다.")
    if any(not re.fullmatch(r"\d{1,10}", s) for s in args.store_id):
        parser.error("판매점 ID는 숫자여야 합니다.")
    try:
        # Portal keys may be supplied in URL-encoded form.
        key = urllib.parse.unquote(key)
        store_rows = fetch("getStoreInfoSvc.do", {}, key, {"entpId", "entpName"})
        stores = index_rows(store_rows, "entpId")
        if args.list_stores:
            result = [{k: r.get(k, "") for k in ("entpId", "entpName", "roadAddrBasic", "plmkAddrBasic")}
                      for r in stores.values()
                      if args.contains in " ".join(r.get(k, "") for k in
                                                   ("entpName", "roadAddrBasic", "plmkAddrBasic"))]
        else:
            selected = set(args.store_id)
            if not selected.issubset(stores):
                raise ProbeError("선택한 판매점 ID를 판매점 목록에서 찾지 못했습니다.")
            products = index_rows(fetch("getProductInfoSvc.do", {}, key, {"goodId", "goodName"}), "goodId")
            all_rows = []
            for store_id in sorted(selected):
                all_rows.extend(fetch("getProductPriceInfoSvc", {
                    "goodInspectDay": args.date.strftime("%Y%m%d"), "entpId": store_id
                }, key, {"entpId", "goodId", "goodInspectDay", "goodPrice"}))
            normalized, rejected = normalize_prices(all_rows, stores, products, args.date)
            result = {
                "source": SOURCE, "fetchedAt": datetime.now(timezone.utc).isoformat(),
                "surveyDate": args.date.isoformat(), "requestedStoreCount": len(selected),
                "acceptedRows": len(normalized), "rejectedRows": rejected,
                "notice": "정기 조사 가격이며 실시간 판매가·재고를 보장하지 않습니다.",
                "records": normalized,
            }
        output = json.dumps(result, ensure_ascii=False, indent=2)
        if args.output:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            temporary = args.output.with_suffix(args.output.suffix + ".tmp")
            temporary.write_text(output + "\n", encoding="utf-8")
            temporary.replace(args.output)
        else:
            print(output)
    except ProbeError as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
