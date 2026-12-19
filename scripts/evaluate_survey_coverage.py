"""Reproducible historical basket coverage analysis. No live price or route claims."""
import argparse
import itertools
import json
import math
import random
import statistics
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KST = timezone(timedelta(hours=9))


def distance_km(a, b):
    lat1, lat2 = map(math.radians, (a[0], b[0]))
    dlat = lat2 - lat1
    dlng = math.radians(b[1] - a[1])
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 6371.0088 * 2 * math.asin(min(1, math.sqrt(h)))


def evaluate(catalog, origin, radius, trials, seed):
    stores = [s for s in catalog["stores"] if distance_km(origin, (s["lat"], s["lng"])) <= radius]
    ids = [s["id"] for s in stores]
    products = catalog["products"]
    prices = [{sid: p["prices"][sid]["price"] for sid in ids if sid in p["prices"]
               and p["prices"][sid].get("comparable") and p["prices"][sid].get("price", 0) > 0}
              for p in products]
    pairs = list(itertools.combinations(ids, 2))
    results = []
    rng = random.Random(seed)
    for size in (3, 5, 10):
        if len(products) < size:
            continue
        single_count = split_count = both_count = cheaper_count = 0
        savings = []
        for _ in range(trials):
            basket = [prices[i] for i in rng.sample(range(len(products)), size)]
            singles = [sum(p[s] for p in basket) for s in ids if all(s in p for p in basket)]
            splits = []
            for a, b in pairs:
                if not all(a in p or b in p for p in basket):
                    continue
                chosen = [a if a in p and (b not in p or p[a] <= p[b]) else b for p in basket]
                if len(set(chosen)) == 2:
                    splits.append(sum(p[s] for p, s in zip(basket, chosen)))
            single_count += bool(singles)
            split_count += bool(splits)
            if singles and splits:
                both_count += 1
                saving = min(singles) - min(splits)
                if saving > 0:
                    cheaper_count += 1
                    savings.append(saving)
        results.append({"basket_size": size, "trials": trials, "single_complete": single_count,
                        "two_store_assignment_complete": split_count, "both_available": both_count,
                        "split_cheaper_before_travel": cheaper_count,
                        "median_positive_gross_saving_krw": statistics.median(savings) if savings else None})
    return {"observed_date": catalog["observedDate"], "source_sha256": catalog["source"].get("sha256"),
            "origin": origin, "radius_km": radius, "nearby_stores": len(ids), "products": len(products),
            "products_at_two_or_more_stores": sum(len(p) >= 2 for p in prices), "seed": seed,
            "baskets": results, "limitations": ["과거 조사 가격이며 현재 판매가·재고가 아님",
            "상품명·제조사 연결로 바코드 일치는 별도 검증 필요", "이동비·재고·회원 조건 미반영",
            "균등 무작위 상품 표본으로 실제 고객 장바구니를 대표하지 않음"]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--trials", type=int, default=1000)
    p.add_argument("--seed", type=int, default=20261218)
    p.add_argument("--lat", type=float, default=37.440127)
    p.add_argument("--lng", type=float, default=126.807850)
    p.add_argument("--radius", type=float, default=10)
    p.add_argument("--output", type=Path)
    a = p.parse_args()
    if not (1 <= a.trials <= 10000 and -90 <= a.lat <= 90 and -180 <= a.lng <= 180 and 0 < a.radius <= 100):
        p.error("표본 수·좌표·반경 범위를 확인하세요")
    catalog = json.loads((ROOT / "public/data/catalog.json").read_text(encoding="utf8"))
    result = evaluate(catalog, (a.lat, a.lng), a.radius, a.trials, a.seed)
    result["evaluated_at"] = datetime.now(KST).isoformat(timespec="seconds")
    output = json.dumps(result, ensure_ascii=False, indent=2)
    if a.output:
        a.output.write_text(output + "\n", encoding="utf8")
    print(output)


if __name__ == "__main__":
    main()
