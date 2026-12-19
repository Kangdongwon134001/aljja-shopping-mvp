"""Reproducible synthetic pilot benchmark. Does not contact stores or use real data."""
import argparse
import csv
import json
import math
import platform
import statistics
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from partner_feed import FIELDS, PRICE_TTL, STOCK_TTL, import_csv, now_ms, snapshot


def run(stores, products):
    count = stores * products
    if not 1 <= count <= 10000:
        raise ValueError("허용 쌍은 1~10,000개여야 합니다")
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        data = root / "public/data"
        data.mkdir(parents=True)
        ss = [{"id": f"s{i}"} for i in range(stores)]
        ps = [{"id": f"p{i}"} for i in range(products)]
        pairs = [{"storeId": s["id"], "productId": p["id"]} for s in ss for p in ps]
        (data / "catalog.json").write_text(json.dumps({"stores": ss, "products": ps}), encoding="utf8")
        (data / "places.json").write_text('{"places":[]}', encoding="utf8")
        access, db, source = root / "access.json", root / "feed.db", root / "events.csv"
        access.write_text(json.dumps({"schemaVersion": 1, "partners": [{"id": "synthetic",
            "publicName": "모의 자료", "authorizationRef": "synthetic-benchmark-only", "pairs": pairs}]}), encoding="utf8")
        now = now_ms()
        stamp = datetime.fromtimestamp((now - 60000) / 1000, timezone.utc).isoformat(timespec="milliseconds")
        with source.open("w", encoding="utf8", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(FIELDS)
            for i, pair in enumerate(pairs):
                writer.writerow([f"e{i}", pair["storeId"], pair["productId"], 1000 + i % 5000,
                                 "unconditional_unit", "", stamp, "available", stamp])
        start = time.perf_counter()
        inserted = import_csv(db, access, "synthetic", source, now, root)
        import_ms = (time.perf_counter() - start) * 1000
        start = time.perf_counter()
        replay = import_csv(db, access, "synthetic", source, now, root)
        replay_ms = (time.perf_counter() - start) * 1000

        def read(_):
            start = time.perf_counter()
            rows = snapshot(db, access, now, root)["records"]
            assert len(rows) == count and all(r["stockStatus"] == "available" for r in rows)
            return (time.perf_counter() - start) * 1000

        read(0)
        with ThreadPoolExecutor(max_workers=4) as executor:
            times = sorted(executor.map(read, range(12)))
        expired_stock = snapshot(db, access, now + STOCK_TTL, root)["records"]
        expired_price = snapshot(db, access, now + PRICE_TTL, root)["records"]
        assert all(r["stockStatus"] == "unknown" and r["priceKRW"] is not None for r in expired_stock)
        assert all(r["priceKRW"] is None for r in expired_price)
        assert inserted["inserted"] == count and replay["duplicates"] == count
        return {"kind": "synthetic_local_only", "python": platform.python_version(), "stores": stores,
            "products": products, "pairs": count, "inserted": inserted["inserted"], "replayed": replay["duplicates"],
            "import_ms": round(import_ms, 1), "replay_ms": round(replay_ms, 1), "read_workers": 4,
            "read_samples": len(times), "read_p50_ms": round(statistics.median(times), 1),
            "read_p95_ms": round(times[math.ceil(len(times) * .95) - 1], 1),
            "sqlite_bytes": db.stat().st_size, "expiry_checks": "pass"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stores", type=int, default=50)
    parser.add_argument("--products", type=int, default=100)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    result = json.dumps(run(args.stores, args.products), indent=2, ensure_ascii=False)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf8")
    print(result)
