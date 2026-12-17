"""Validate the published snapshot and print measurable coverage."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
catalog = json.loads((ROOT / "public/data/catalog.json").read_text(encoding="utf-8"))
roads = json.loads((ROOT / "public/data/roads.json").read_text(encoding="utf-8"))
stores, products = catalog["stores"], catalog["products"]
assert catalog["schemaVersion"] == 1 and stores and products
store_ids = {s["id"] for s in stores}
assert len(store_ids) == len(stores)
assert len({p["id"] for p in products}) == len(products)
for product in products:
    assert product["name"] and product["maker"] and product["prices"]
    for store_id, price in product["prices"].items():
        assert store_id in store_ids and price["price"] > 0
        assert price["date"] == catalog["observedDate"]
        assert isinstance(price["comparable"], bool)
south, west, north, east = roads["bounds"]
assert all(south <= s["lat"] <= north and west <= s["lng"] <= east for s in stores)
records = sum(len(p["prices"]) for p in products)
shared = sum(sum(p["prices"].get(s["id"], {}).get("comparable", False) for s in stores) >= 2 for p in products)
print(json.dumps({
    "observedDate": catalog["observedDate"], "products": len(products), "stores": len(stores),
    "priceRecords": records, "comparableAcrossStores": shared,
    "sharedProductRate": round(shared / len(products), 4),
    "storesInGraphBounds": len(stores), "unmappedStoreIds": 0,
    "note": "연결된 매장 기준이며 전체 원본 매장의 위치 연결률은 아닙니다."
}, ensure_ascii=False, indent=2))

