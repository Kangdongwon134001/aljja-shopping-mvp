"""Validate field-observation CSV and summarize eligible comparison pairs."""
import argparse
import csv
import json
from datetime import datetime
from pathlib import Path

FIELDS = "visit_id store_id sku_id observed_at price_krw quantity price_type conditions price_source stock_status stock_source verified_at verified_price_krw verified_quantity verified_price_type verified_conditions verified_price_source verified_stock_status verified_stock_source notes".split()
PRICE_TYPES = {"regular", "sale", "member", "bundle", "unknown"}
PRICE_SOURCES = {"shelf_tag", "receipt", "staff", "partner", "official_app", "unknown"}
STOCK_STATES = {"available", "out", "not_seen", "unknown"}
STOCK_SOURCES = {"shelf", "staff", "partner", "unknown"}


def timestamp(value):
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise ValueError("시각에 시간대가 필요합니다")
    return parsed


def price_fields(row, prefix=""):
    kind = row[prefix + "price_type"] or "unknown"
    source = row[prefix + "price_source"] or "unknown"
    amount, quantity = row[prefix + "price_krw"], row[prefix + "quantity"]
    condition = row[prefix + "conditions"]
    if kind not in PRICE_TYPES or source not in PRICE_SOURCES:
        raise ValueError("가격 유형 또는 출처가 올바르지 않습니다")
    if kind == "unknown":
        if amount or quantity:
            raise ValueError("미확인 가격에는 금액과 수량을 비웁니다")
        return None
    if not amount.isdecimal() or not quantity.isdecimal() or int(amount) < 1 or int(quantity) < 1 or source == "unknown":
        raise ValueError("확인한 가격에는 양수 금액·수량·출처가 필요합니다")
    if kind in {"member", "bundle"} and not condition:
        raise ValueError("회원가·묶음가의 조건이 필요합니다")
    return int(amount), int(quantity), kind, condition


def stock_fields(row, prefix=""):
    status = row[prefix + "stock_status"] or "unknown"
    source = row[prefix + "stock_source"] or "unknown"
    if status not in STOCK_STATES or source not in STOCK_SOURCES:
        raise ValueError("재고 상태 또는 출처가 올바르지 않습니다")
    if status == "out" and source not in {"staff", "partner"}:
        raise ValueError("품절은 직원 또는 제휴 자료로 확인해야 합니다")
    if status == "available" and source == "unknown":
        raise ValueError("재고 확인 출처가 필요합니다")
    return status


def summarize(rows):
    seen = set()
    prices = stocks = verifications = price_pairs = price_matches = stock_pairs = stock_matches = difference = 0
    for line, row in enumerate(rows, 2):
        try:
            key = tuple(row[k] for k in ("visit_id", "store_id", "sku_id"))
            if not all(key) or key in seen:
                raise ValueError("방문·매장·상품 ID가 비었거나 중복되었습니다")
            seen.add(key)
            observed = timestamp(row["observed_at"])
            price, stock = price_fields(row), stock_fields(row)
            prices += price is not None
            stocks += stock in {"available", "out"}
            verification = any(row[k] for k in FIELDS if k.startswith("verified_"))
            if not verification:
                continue
            verifications += 1
            verified = timestamp(row["verified_at"])
            minutes = (verified - observed).total_seconds() / 60
            if minutes < 0:
                raise ValueError("재확인 시각이 최초 관측보다 빠릅니다")
            second_price, second_stock = price_fields(row, "verified_"), stock_fields(row, "verified_")
            if (minutes <= 30 and price and second_price and price[1:] == second_price[1:]):
                price_pairs += 1
                price_matches += price[0] == second_price[0]
                difference += abs(price[0] - second_price[0])
            if minutes <= 15 and stock in {"available", "out"} and second_stock in {"available", "out"}:
                stock_pairs += 1
                stock_matches += stock == second_stock
        except (ValueError, KeyError, TypeError) as error:
            raise ValueError(f"{line}행 확인 필요 · {error}") from error
    return {"조사_시도": len(seen), "가격_확인": prices, "가격_확인율": prices / len(seen) if seen else None,
            "재고_상태_확인": stocks, "재확인_기록": verifications, "가격_비교쌍": price_pairs,
            "가격_비교제외_또는_미재확인": prices - price_pairs,
            "가격_일치율": price_matches / price_pairs if price_pairs else None,
            "가격_평균절대차_원": difference / price_pairs if price_pairs else None,
            "재고_비교쌍": stock_pairs, "재고_비교제외_또는_미재확인": stocks - stock_pairs,
            "재고_일치율": stock_matches / stock_pairs if stock_pairs else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    args = parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            if not reader.fieldnames or not set(FIELDS).issubset(reader.fieldnames):
                raise ValueError("조사표 열이 누락되었습니다")
            rows = [{k: (v or "").strip() for k, v in row.items() if k is not None} for row in reader]
        print(json.dumps(summarize(rows), ensure_ascii=False, indent=2))
    except (OSError, ValueError) as error:
        parser.exit(1, f"오류 · {error}\n")


if __name__ == "__main__":
    main()
