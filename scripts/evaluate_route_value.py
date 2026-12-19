"""Historical, reproducible route-value sensitivity analysis.

Requires numpy and scipy. Uses the same directed road flags and 300 m snap
limit as src/road-worker.ts. This is a simulation, not a live price audit.
"""
import argparse
import itertools
import json
import math
import random
import re
import statistics
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = (37.440127, 126.807850)
DESTINATION_ID = "lotte-gwangmyeong-iljik"
GROUPS = {
    "우유": r"우유", "계란": r"계란|달걀", "두부": r"두부",
    "즉석밥": r"즉석밥|햇반", "면": r"라면|우동|국수",
    "생수": r"생수|먹는샘물|삼다수", "커피": r"커피",
    "휴지": r"화장지|휴지|물티슈", "세제": r"세제",
    "과자": r"초코파이|새우깡|비스킷|쿠키|과자",
}


def geo_km(a, b):
    lat1, lat2 = map(math.radians, (a[0], b[0]))
    dlat, dlng = lat2 - lat1, math.radians(b[1] - a[1])
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))


def corridor_km(p, a, b):
    scale = math.cos(math.radians((a[0] + b[0]) / 2))
    x, y = (b[1] - a[1]) * scale, b[0] - a[0]
    px, py = (p[1] - a[1]) * scale, p[0] - a[0]
    t = max(0, min(1, (px * x + py * y) / (x * x + y * y))) if x or y else 0
    return geo_km(p, (a[0] + t * y, a[1] + t * x / scale))


def road_matrix(graph, points):
    """Directed distances including snap offsets, matching the app worker."""
    nodes = np.asarray(graph["nodes"], dtype=np.float64) / graph["coordinateScale"]
    edges = np.asarray(graph["edges"], dtype=np.int64)
    flags = edges[:, 2]
    a = np.concatenate((edges[(flags & 1) != 0, 0], edges[(flags & 2) != 0, 1]))
    b = np.concatenate((edges[(flags & 1) != 0, 1], edges[(flags & 2) != 0, 0]))
    active = np.intersect1d(np.unique(a), np.unique(b))
    lat, lng = np.radians(nodes[:, 0]), np.radians(nodes[:, 1])
    dlat, dlng = lat[a] - lat[b], lng[a] - lng[b]
    h = np.sin(dlat / 2) ** 2 + np.cos(lat[a]) * np.cos(lat[b]) * np.sin(dlng / 2) ** 2
    weights = 12742000 * np.arcsin(np.minimum(1, np.sqrt(h)))
    # Duplicate directed edges are alternatives, so keep the shortest.
    keys = a * len(nodes) + b
    order = np.argsort(keys)
    keys, weights = keys[order], weights[order]
    unique, starts = np.unique(keys, return_index=True)
    weights = np.minimum.reduceat(weights, starts)
    roads = csr_matrix((weights, (unique // len(nodes), unique % len(nodes))), shape=(len(nodes), len(nodes)))
    snaps = {}
    for name, point in points.items():
        pl, po = map(math.radians, point)
        hh = np.sin((lat[active] - pl) / 2) ** 2 + np.cos(pl) * np.cos(lat[active]) * np.sin((lng[active] - po) / 2) ** 2
        idx = int(np.argmin(hh))
        snaps[name] = (int(active[idx]), float(12742000 * np.arcsin(min(1, np.sqrt(hh[idx])))))
    indices = sorted({i for i, offset in snaps.values() if offset <= 300})
    distances = dijkstra(roads, directed=True, indices=indices)
    row = {node: i for i, node in enumerate(indices)}
    result = {}
    for x, xp in points.items():
        xi, xo = snaps[x]
        for y, yp in points.items():
            yi, yo = snaps[y]
            if x == y or geo_km(xp, yp) * 1000 < 1:
                result[x, y] = 0
            elif xo <= 300 and yo <= 300 and math.isfinite(distances[row[xi], yi]):
                result[x, y] = float(distances[row[xi], yi]) + xo + yo
    return result, {k: round(v[1]) for k, v in snaps.items()}


def make_routes(ids, matrix, destination):
    end = "destination" if destination else "origin"
    baseline = matrix.get(("origin", end), 0 if not destination else None)
    if baseline is None:
        return {}, {}
    def length(stops):
        path = ["origin", *stops, end]
        parts = [matrix.get((a, b)) for a, b in zip(path, path[1:])]
        if any(p is None for p in parts):
            return None
        return max(0, sum(parts) - baseline)
    single = {s: length([s]) for s in ids}
    pair = {}
    for a, b in itertools.combinations(ids, 2):
        options = [d for d in (length([a, b]), length([b, a])) if d is not None]
        if options:
            pair[a, b] = min(options)
    return {s: d for s, d in single.items() if d is not None}, pair


def evaluate(baskets, prices, ids, single_routes, pair_routes):
    both = single_ok = split_ok = gross_cheaper = net_cheaper = time_cheaper = 0
    fuel_low_cheaper = fuel_high_cheaper = time_10min_cheaper = 0
    positives = []
    signed_savings = []
    for basket in baskets:
        records = [prices[i] for i in basket]
        singles = []
        for s in ids:
            if s in single_routes and all(s in p for p in records):
                singles.append((sum(p[s] for p in records), single_routes[s]))
        splits = []
        for (a, b), distance in pair_routes.items():
            chosen_a = chosen_b = False
            total = 0
            for p in records:
                if a in p and (b not in p or p[a] <= p[b]):
                    chosen_a = True
                    total += p[a]
                elif b in p:
                    chosen_b = True
                    total += p[b]
                else:
                    break
            else:
                if chosen_a and chosen_b:
                    splits.append((total, distance))
        single_ok += bool(singles)
        split_ok += bool(splits)
        if not singles or not splits:
            continue
        both += 1
        gross = min(p for p, _ in singles) - min(p for p, _ in splits)
        gross_cheaper += gross > 0
        # The same fuel assumption applies to both alternatives.
        net_single = min(p + round(d / 1000 * 1817.33 / 12) for p, d in singles)
        net_split = min(p + round(d / 1000 * 1817.33 / 12) for p, d in splits)
        saving = net_single - net_split
        for fuel, efficiency, label in ((1500, 18, "low"), (2200, 6, "high")):
            one = min(p + round(d / 1000 * fuel / efficiency) for p, d in singles)
            two = min(p + round(d / 1000 * fuel / efficiency) for p, d in splits)
            if label == "low":
                fuel_low_cheaper += one > two
            else:
                fuel_high_cheaper += one > two
        net_cheaper += saving > 0
        time_cheaper += saving > 10000 * 5 / 60
        time_10min_cheaper += saving > 10000 * 10 / 60
        signed_savings.append(saving)
        if saving > 0:
            positives.append(saving)
    return {"trials": len(baskets), "single_complete": single_ok,
            "two_store_complete": split_ok, "both_comparable": both,
            "split_cheaper_goods_only": gross_cheaper,
            "split_cheaper_after_fuel": net_cheaper,
            "split_cheaper_after_fuel_and_5min": time_cheaper,
            "split_cheaper_after_fuel_and_10min": time_10min_cheaper,
            "split_cheaper_low_fuel_scenario": fuel_low_cheaper,
            "split_cheaper_high_fuel_scenario": fuel_high_cheaper,
            "median_signed_net_saving_krw": statistics.median(signed_savings) if signed_savings else None,
            "median_positive_net_saving_krw": statistics.median(positives) if positives else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trials", type=int, default=1000)
    parser.add_argument("--seed", type=int, default=20261220)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 1 <= args.trials <= 10000:
        parser.error("trials must be 1–10000")
    data = ROOT / "public/data"
    catalog = json.loads((data / "catalog.json").read_text(encoding="utf8"))
    graph = json.loads((data / "roads.json").read_text(encoding="utf8"))
    stores = {s["id"]: (s["lat"], s["lng"]) for s in catalog["stores"]}
    destination = stores[DESTINATION_ID]
    points = {**stores, "origin": ORIGIN, "destination": destination}
    matrix, snaps = road_matrix(graph, points)
    products = catalog["products"]
    prices = [{s: p["price"] for s, p in x["prices"].items()
               if s in stores and p.get("comparable") and p["price"] > 0} for x in products]
    groups, used = {}, set()
    for label, pattern in GROUPS.items():
        group = [i for i, p in enumerate(products) if i not in used and re.search(pattern, p["name"])]
        groups[label] = group
        used.update(group)
    if any(not v for v in groups.values()):
        raise ValueError("A routine category has no products")
    rng = random.Random(args.seed)
    baskets = {}
    for size in (3, 5, 10):
        baskets["uniform", size] = [rng.sample(range(len(products)), size) for _ in range(args.trials)]
        baskets["routine", size] = [
            [rng.choice(groups[g]) for g in rng.sample(list(groups), size)] for _ in range(args.trials)]
    results = []
    for commute in (False, True):
        for radius in (3, 5, 10):
            ids = sorted((s for s, point in stores.items()
                          if (corridor_km(point, ORIGIN, destination) if commute else geo_km(ORIGIN, point)) <= radius),
                         key=lambda s: geo_km(ORIGIN, stores[s]))
            single, pairs = make_routes(ids, matrix, commute)
            for (profile, size), samples in baskets.items():
                results.append({"mode": "commute" if commute else "roundtrip",
                    "radius_km": radius, "profile": profile, "basket_size": size,
                    "stores_in_scope": len(ids), "routable_single_stores": len(single),
                    **evaluate(samples, prices, ids, single, pairs)})
    result = {"kind": "historical_simulation_not_live", "observed_date": catalog["observedDate"],
        "source_sha256": catalog["source"]["sha256"], "seed": args.seed, "trials_per_cell": args.trials,
        "origin": ORIGIN, "destination": destination, "fuel_krw_per_l": 1817.33, "km_per_l": 12,
        "time_penalty_krw_per_extra_stop": 10000 * 5 / 60, "snap_offsets_m": snaps,
        "sensitivity": {"low_fuel": [1500, 18], "high_fuel": [2200, 6],
            "units": ["KRW/L", "km/L"], "time_value_krw_per_hour": 10000},
        "routine_candidate_counts": {k: len(v) for k, v in groups.items()},
        "limitations": ["과거 조사 가격을 의도적으로 사용한 모의 시험",
            "바코드·회원 조건·재고·주차비·통행료·교통 상황 미검증",
            "일상 유형도 임의 정규식 표본이며 실제 고객 장바구니를 대표하지 않음",
            "나눠 사기는 2개 매장까지, 상품별 최저가 배정 후 도로망 거리 비교",
            "출퇴근 반경은 출발·도착 직선 구간 기준이며 경로 비용은 도로망 기준",
            "기본 앱 정책에서는 14일 초과 조사 가격을 별도 선택 없이 비교하지 않음"],
        "results": results}
    output = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8")
    else:
        print(output)


if __name__ == "__main__":
    main()
