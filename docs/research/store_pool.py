"""Count location-only records near the example origin. No store is verified."""
import json
from math import asin, cos, radians, sin, sqrt
from pathlib import Path

ORIGIN = (37.440127, 126.807850)


def distance_km(lat, lng, origin=ORIGIN):
    a, b = map(radians, origin)
    c, d = map(radians, (lat, lng))
    h = sin((c - a) / 2) ** 2 + cos(a) * cos(c) * sin((d - b) / 2) ** 2
    return 12742 * asin(sqrt(min(1.0, max(0.0, h))))


def summarize(places, radius):
    result = {}
    for category in ("슈퍼마켓", "편의점"):
        rows = [p for p in places if p["category"] == category and distance_km(p["lat"], p["lng"]) <= radius]
        result[category] = {"records": len(rows), "unique_addresses": len({"".join(p["address"].split()) for p in rows})}
    return result


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[2] / "public/data/places.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    print(json.dumps({"source_month": data["sourceMonth"], "origin": ORIGIN,
        "bounds": data["bounds"], "radii_km": {str(r): summarize(data["places"], r) for r in (1, 3, 5, 10)}},
        ensure_ascii=False, indent=2))
