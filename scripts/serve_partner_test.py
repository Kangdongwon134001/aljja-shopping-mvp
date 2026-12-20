"""Browser-test fixture only. Never use these synthetic prices as real offers."""
import csv
import json
import os
import tempfile
from datetime import datetime, timezone
from http.server import ThreadingHTTPServer
from pathlib import Path

from partner_feed import FIELDS, ROOT, handler_for, import_csv, now_ms


def main():
    catalog = json.loads((ROOT / "public/data/catalog.json").read_text(encoding="utf8"))
    store = "gs-eungye"
    product = next(p["id"] for p in catalog["products"] if p["prices"].get(store, {}).get("comparable"))
    second = next(p["id"] for p in catalog["products"] if p["id"] != product and p["prices"].get(store, {}).get("comparable"))
    os.environ["ALJJA_PARTNER_WRITE_TOKENS"] = json.dumps({"test": "synthetic-browser-test-token-" + "x" * 32})
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        access, db, source = root / "access.json", root / "feed.db", root / "feed.csv"
        access.write_text(json.dumps({"schemaVersion": 1, "partners": [{"id": "test",
            "publicName": "시험용 자료", "authorizationRef": "synthetic-browser-test-only",
            "pairs": [{"storeId": store, "productId": p} for p in (product, second)]}]}), encoding="utf8")
        stamp = datetime.now(timezone.utc).isoformat()
        with source.open("w", newline="", encoding="utf8") as stream:
            writer = csv.writer(stream)
            writer.writerow(FIELDS)
            writer.writerow(["test1", store, product, "1234", "unconditional_unit", "", stamp, "available", stamp])
        import_csv(db, access, "test", source, now_ms())
        with ThreadingHTTPServer(("127.0.0.1", 4193), handler_for(db, access)) as server:
            server.serve_forever()


if __name__ == "__main__":
    main()
