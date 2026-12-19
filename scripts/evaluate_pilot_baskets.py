"""Compare one-, two-, and three-store baskets in historical pilot candidates."""
import argparse
import itertools
import json
import random
import statistics
from pathlib import Path

from evaluate_price_dispersion import ROOT, ORIGIN, distance, point, shortlist


def costs(rows):
    """Return the cheapest one-, two-, and three-store goods totals."""
    if not rows or any(len(row) != 3 for row in rows):
        raise ValueError("three prices per product required")
    single = min(sum(row[i] for row in rows) for i in range(3))
    double = min(sum(min(row[i], row[j]) for row in rows)
                 for i, j in itertools.combinations(range(3), 2))
    triple = sum(min(row) for row in rows)
    return single, double, triple


def evaluate(catalog, trials, seed):
    stores = [s for s in catalog["stores"] if distance(ORIGIN, point(s)) <= 10]
    candidates = shortlist(stores, catalog["products"])[:2]
    rng = random.Random(seed)
    results = []
    for candidate in candidates:
        ids = candidate["store_ids"]
        common = [p for p in catalog["products"] if all(
            s in p["prices"] and p["prices"][s].get("comparable") and
            p["prices"][s]["price"] > 0 for s in ids)]
        rows = [tuple(p["prices"][s]["price"] for s in ids) for p in common]
        sizes = []
        for size in (3, 5, 10, 20):
            if size > len(rows):
                continue
            gains_two, gains_three = [], []
            for _ in range(trials):
                one, two, three = costs(rng.sample(rows, size))
                gains_two.append(one - two)
                gains_three.append(two - three)
            def summarize(values):
                positive = [v for v in values if v > 0]
                return {"positive_count": len(positive),
                        "median_all_krw": statistics.median(values),
                        "median_positive_krw": statistics.median(positive) if positive else None,
                        "above_assumed_cost_krw": {str(cost): sum(v > cost for v in values)
                                                   for cost in (500, 985, 2000)}}
            sizes.append({"items": size, "trials": trials, "two_vs_one": summarize(gains_two),
                          "three_vs_two": summarize(gains_three)})
        results.append({"candidate": candidate, "common_products": len(rows), "baskets": sizes})
    return {"kind": "historical_goods_only_simulation", "observed_date": catalog["observedDate"],
            "source_sha256": catalog["source"]["sha256"], "seed": seed, "results": results,
            "cost_thresholds": "985원은 추가 1km 유류비 약 151.44원과 5분 시간값 약 833.33원의 합을 반올림한 가정",
            "limitations": ["공통 상품 균등 추출이며 실제 구매 분포가 아님",
                            "이동비·시간·재고·행사·회원 조건을 반영하지 않음",
                            "상품명·제조사 매칭으로 바코드와 규격 재확인 필요",
                            "두 번째·세 번째 점포의 추가 이익은 방문 비용 전 상한"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trials", type=int, default=5000)
    parser.add_argument("--seed", type=int, default=20261220)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 1 <= args.trials <= 100000:
        parser.error("trials must be between 1 and 100000")
    catalog = json.loads((ROOT / "public/data/catalog.json").read_text(encoding="utf8"))
    output = json.dumps(evaluate(catalog, args.trials, args.seed), ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8")
    else:
        print(output)


if __name__ == "__main__":
    main()
