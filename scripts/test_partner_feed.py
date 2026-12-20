"""Run with python -m unittest discover -s scripts -p 'test_*.py'."""
import csv
import json
import os
import tempfile
import threading
import unittest
from datetime import datetime, timezone
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from partner_feed import FIELDS, PRICE_TTL, STOCK_TTL, handler_for, import_csv, purge_revoked, snapshot


class PartnerFeedTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        data = self.root / "public/data"
        data.mkdir(parents=True)
        (data / "catalog.json").write_text(json.dumps({"stores": [{"id": "s1"}, {"id": "s2"}],
            "products": [{"id": "p1"}, {"id": "p2"}]}), encoding="utf8")
        (data / "places.json").write_text(json.dumps({"places": []}), encoding="utf8")
        self.access = self.root / "access.json"
        self.manifest = {"schemaVersion": 1, "partners": [{"id": "test", "publicName": "시험 매장",
            "authorizationRef": "synthetic-test-only", "pairs": [{"storeId": "s1", "productId": "p1"}]}]}
        self.write_access()
        self.db, self.csv = self.root / "feed.db", self.root / "feed.csv"
        self.now = int(datetime(2026, 12, 18, 12, tzinfo=timezone.utc).timestamp() * 1000)

    def write_access(self):
        self.access.write_text(json.dumps(self.manifest), encoding="utf8")

    def row(self, **changes):
        row = dict(zip(FIELDS, ["e1", "s1", "p1", "1200", "unconditional_unit", "",
            "2026-12-18T20:55:00+09:00", "available", "2026-12-18T20:55:00+09:00"]))
        return {**row, **changes}

    def ingest(self, *rows):
        with self.csv.open("w", newline="", encoding="utf8") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        return import_csv(self.db, self.access, "test", self.csv, self.now, self.root)

    def get(self, now=None):
        return snapshot(self.db, self.access, self.now if now is None else now, self.root)["records"]

    def test_import_replay_and_independent_clocks(self):
        self.assertEqual(self.ingest(self.row()), {"inserted": 1, "duplicates": 0})
        self.assertEqual(self.ingest(self.row()), {"inserted": 0, "duplicates": 1})
        record = self.get()[0]
        self.assertEqual((record["priceKRW"], record["stockStatus"]), (1200, "available"))
        self.assertEqual((self.get(self.now + STOCK_TTL)[0]["priceKRW"],
                          self.get(self.now + STOCK_TTL)[0]["stockStatus"]), (1200, "unknown"))
        self.assertIsNone(self.get(self.now + PRICE_TTL)[0]["priceKRW"])

    def test_rejects_unapproved_pair_and_future(self):
        for changes in ({"store_id": "s2"}, {"product_id": "p2"},
                        {"price_observed_at": "2026-12-19T00:00:00Z"}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.ingest(self.row(**changes))
        self.assertFalse(self.db.exists())

    def test_rejects_conditional_price_and_naive_time(self):
        for changes in ({"price_basis": "bundle"}, {"conditions": "member"},
                        {"price_observed_at": "2026-12-18T11:00:00"}, {"price_krw": "0"},
                        {"stock_observed_at": ""}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.ingest(self.row(**changes))

    def test_conflicting_id_rolls_back_entire_batch(self):
        self.ingest(self.row())
        with self.assertRaises(ValueError):
            self.ingest(self.row(event_id="e2", price_observed_at="2026-12-18T11:30:00Z"),
                        self.row(price_krw="1300"))
        self.assertEqual(self.get()[0]["priceKRW"], 1200)
        self.assertEqual(self.ingest(self.row(event_id="e2", price_observed_at="2026-12-18T11:30:00Z"))["inserted"], 1)

    def test_conflicting_observation_is_rejected(self):
        self.ingest(self.row())
        with self.assertRaises(ValueError):
            self.ingest(self.row(event_id="e2", price_krw="1300"))

    def test_out_of_order_and_retractions(self):
        self.ingest(self.row())
        self.ingest(self.row(event_id="older", price_krw="900", price_observed_at="2026-12-18T10:00:00Z",
                             stock_status="out", stock_observed_at="2026-12-18T10:00:00Z"))
        self.assertEqual(self.get()[0]["priceKRW"], 1200)
        self.ingest(self.row(event_id="retract", price_krw="", price_basis="",
                             price_observed_at="2026-12-18T12:00:00Z", stock_status="unknown",
                             stock_observed_at="2026-12-18T12:00:00Z"))
        self.assertIsNone(self.get()[0]["priceKRW"])
        self.assertEqual(self.get()[0]["stockStatus"], "unknown")

    def test_revoking_scope_removes_served_records(self):
        self.ingest(self.row())
        with self.assertRaises(ValueError):
            purge_revoked(self.db, self.access, "test", root=self.root)
        with self.assertRaises(ValueError):
            purge_revoked(self.db, self.access, "test", ("s1", "p1"), self.root)
        self.manifest["partners"] = []
        self.write_access()
        self.assertEqual(self.get(), [])
        with self.assertRaises(ValueError):
            self.ingest(self.row())
        self.assertEqual(purge_revoked(self.db, self.access, "test", ("s1", "p1"), self.root), 1)
        self.manifest["partners"] = [{"id": "test", "publicName": "시험 매장", "authorizationRef": "test",
            "pairs": [{"storeId": "s1", "productId": "p1"}]}]
        self.write_access()
        self.assertEqual(self.get(), [])

    def test_duplicate_ownership_rejected(self):
        self.manifest["partners"].append({**self.manifest["partners"][0], "id": "other"})
        self.write_access()
        with self.assertRaises(ValueError):
            self.ingest(self.row())

    def test_http_loopback_and_no_cache(self):
        self.ingest(self.row())
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler_for(self.db, self.access, self.root))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 2)
        self.addCleanup(server.shutdown)
        url = f"http://127.0.0.1:{server.server_port}/api/partner/snapshot"
        with urlopen(url) as response:
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertEqual(json.load(response)["schemaVersion"], 1)
        for headers in ({"Host": "example.org"}, {"Origin": "https://example.org"}, {"Host": "["}):
            with self.subTest(headers=headers), self.assertRaises(HTTPError) as error:
                urlopen(Request(url, headers=headers))
            self.assertEqual(error.exception.code, 403)

    def test_cors_allows_only_configured_https_origins(self):
        self.ingest(self.row())
        with patch.dict(os.environ, {"ALJJA_PARTNER_ALLOWED_ORIGINS": "https://site.example"}):
            handler = handler_for(self.db, self.access, self.root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 2)
        self.addCleanup(server.shutdown)
        url = f"http://127.0.0.1:{server.server_port}/api/partner/snapshot"
        with urlopen(Request(url, headers={"Origin": "https://site.example"})) as response:
            self.assertEqual(response.headers["Access-Control-Allow-Origin"], "https://site.example")
        request = Request(url, method="OPTIONS", headers={"Origin": "https://site.example",
            "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type"})
        with urlopen(request) as response:
            self.assertEqual(response.status, 204)
        with self.assertRaises(HTTPError) as error:
            urlopen(Request(url, headers={"Origin": "https://other.example"}))
        self.assertEqual(error.exception.code, 403)
        with patch.dict(os.environ, {"ALJJA_PARTNER_ALLOWED_ORIGINS": "http://site.example"}):
            with self.assertRaises(ValueError):
                handler_for(self.db, self.access, self.root)

    def test_authenticated_http_intake_and_scope(self):
        token = "synthetic-test-token-" + "x" * 32
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler_for(self.db, self.access, self.root))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 2)
        self.addCleanup(server.shutdown)
        base = f"http://127.0.0.1:{server.server_port}/api/partner"
        stamp = datetime.now(timezone.utc).isoformat()
        row = self.row(price_observed_at=stamp, stock_observed_at=stamp)
        headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}

        def post(body, extra=None):
            return urlopen(Request(base + "/events", data=json.dumps(body).encode(), headers={**headers, **(extra or {})}))

        with patch.dict(os.environ, {"ALJJA_PARTNER_WRITE_TOKENS": json.dumps({"test": token})}):
            with self.assertRaises(HTTPError) as error:
                post({"events": [row]}, {"Authorization": "Bearer wrong"})
            self.assertEqual(error.exception.code, 401)
            with urlopen(Request(base + "/access", headers=headers)) as response:
                access = json.load(response)
                self.assertEqual(access["pairs"], [{"storeId": "s1", "productId": "p1"}])
                self.assertNotIn(token, json.dumps(access))
            with self.assertRaises(HTTPError) as error:
                post({"events": [{**row, "store_id": "s2"}]})
            self.assertEqual(error.exception.code, 400)
            with self.assertRaises(HTTPError) as error:
                post({"events": [row]}, {"Origin": "https://example.org"})
            self.assertEqual(error.exception.code, 403)
            with post({"events": [row]}) as response:
                self.assertEqual(json.load(response), {"inserted": 1, "duplicates": 0})
            with post({"events": [row]}) as response:
                self.assertEqual(json.load(response), {"inserted": 0, "duplicates": 1})
            with urlopen(base + "/snapshot") as response:
                self.assertEqual(json.load(response)["records"][0]["priceKRW"], 1200)
            with urlopen(Request(base + "/history", headers=headers)) as response:
                history = json.load(response)
                self.assertEqual((history["allowedPairs"], history["currentPrices"], history["currentStockChecks"]), (1, 1, 1))
                self.assertEqual(history["recent"][0]["eventId"], "e1")
            with self.assertRaises(HTTPError) as error:
                urlopen(base + "/history")
            self.assertEqual(error.exception.code, 401)


if __name__ == "__main__":
    unittest.main()
