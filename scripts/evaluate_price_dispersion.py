"""Audit branch coverage and price variation in the historical catalog."""
import argparse
import itertools
import json
import math
import statistics
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = (37.440127, 126.807850)


def distance(a, b):
    x, y = map(math.radians, (a[0], b[0]))
    dx, dy = y - x, math.radians(b[1] - a[1])
    h = math.sin(dx / 2) ** 2 + math.cos(x) * math.cos(y) * math.sin(dy / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))


def chain(store):
    name = store["name"]
    for prefix, label in (("GS더프레시", "GS더프레시"), ("롯데슈퍼", "롯데슈퍼"),
                          ("이마트", "이마트"), ("스타필드", "스타필드")):
        if name.startswith(prefix):
            return label
    return name


def point(store):
    return store["lat"], store["lng"]


def summarize(stores, products):
    by_id = {s["id"]: s for s in stores}
    same_pairs = different_pairs = 0
    same_differences, cross_ranges = [], []
    at_least_one = at_least_two = cross_chain = cross_diff = 0
    for product in products:
        prices = [(s, p["price"]) for s, p in product["prices"].items()
                  if s in by_id and p.get("comparable") and p["price"] > 0]
        at_least_one += bool(prices)
        at_least_two += len(prices) >= 2
        chains = {chain(by_id[s]) for s, _ in prices}
        if len(chains) >= 2:
            cross_chain += 1
            spread = max(p for _, p in prices) - min(p for _, p in prices)
            cross_diff += spread > 0
            cross_ranges.append(spread)
        for (a, pa), (b, pb) in itertools.combinations(prices, 2):
            if chain(by_id[a]) != chain(by_id[b]):
                continue
            same_pairs += 1
            if pa != pb:
                different_pairs += 1
                same_differences.append(abs(pa - pb))
    return {"stores": len(stores), "stores_by_chain": dict(Counter(chain(s) for s in stores)),
            "products_total": len(products), "products_with_price": at_least_one,
            "products_at_two_stores": at_least_two, "products_at_two_chains": cross_chain,
            "cross_chain_products_with_price_spread": cross_diff,
            "cross_chain_median_range_krw": statistics.median(cross_ranges) if cross_ranges else None,
            "same_chain_store_product_pairs": same_pairs, "same_chain_unequal_pairs": different_pairs,
            "same_chain_positive_difference_median_krw": statistics.median(same_differences) if same_differences else None}


def shortlist(stores, products):
    candidates = []
    for group in itertools.combinations(stores, 3):
        banners = {chain(s) for s in group}
        # Exclude the ambiguous Starfield banner from this pilot shortlist.
        if len(banners) < 2 or "스타필드" in banners:
            continue
        ids = {s["id"] for s in group}
        complete = [p for p in products if all(s in p["prices"] and p["prices"][s].get("comparable")
                                                for s in ids)]
        separation = max(distance(point(a), point(b)) for a, b in itertools.combinations(group, 2))
        if separation > 5:
            continue
        candidates.append({"stores": [s["name"] for s in group], "store_ids": sorted(ids),
            "chain_count": len({chain(s) for s in group}), "all_three_products": len(complete),
            "max_straight_distance_km": round(separation, 2)})
    return sorted(candidates, key=lambda x: (-x["all_three_products"], x["max_straight_distance_km"]))[:10]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    catalog = json.loads((ROOT / "public/data/catalog.json").read_text(encoding="utf8"))
    stores, products = catalog["stores"], catalog["products"]
    scopes = {}
    for radius in (3, 5, 10):
        subset = [s for s in stores if distance(ORIGIN, point(s)) <= radius]
        scopes[str(radius)] = summarize(subset, products)
    near = [s for s in stores if distance(ORIGIN, point(s)) <= 10]
    result = {"kind": "historical_catalog_audit", "observed_date": catalog["observedDate"],
              "source_sha256": catalog["source"]["sha256"], "origin": ORIGIN,
              "radii_km": scopes, "all_stores": summarize(stores, products),
              "three_store_shortlist_10km": shortlist(near, products),
              "limitations": ["과거 조사 가격이며 매장 영업·재고·협조 여부 미확인",
                  "같은 상품명·제조사 연결이며 바코드와 규격 재확인 필요",
                  "같은 체인 쌍은 상품과 매장 쌍 단위로 세어 관측치가 독립적이지 않음",
                  "세 매장 후보는 서로 다른 2개 이상 브랜드, 최대 직선거리 5km 이내 조건이며 스타필드 표기는 제외함",
                  "과거 공통 상품 수 우선 정렬이며 실제 이동 거리·협력 의사 미반영"]}
    output = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8")
    else:
        print(output)


if __name__ == "__main__":
    main()
