import csv
import io
import json
import unittest
from pathlib import Path

from refresh_prices import build


class PriceRefreshTests(unittest.TestCase):
    def setUp(self):
        root = Path(__file__).resolve().parents[1]
        self.stores = json.loads((root / "config/stores.json").read_text(encoding="utf8"))

    def csv_for(self, stores):
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=["상품명", "조사일", "판매가격", "판매업소", "제조사", "세일여부", "원플러스원"])
        writer.writeheader()
        for store in stores:
            for i in range(60):
                writer.writerow({"상품명": f"상품{i}", "조사일": "2026-11-20", "판매가격": "1000",
                                 "판매업소": store["sourceName"], "제조사": "제조사", "세일여부": "N", "원플러스원": "N"})
        for i in range(1000):
            writer.writerow({"상품명": f"외부상품{i}", "조사일": "2026-11-20", "판매가격": "1000",
                             "판매업소": "다른 판매점", "제조사": "제조사", "세일여부": "N", "원플러스원": "N"})
        return output.getvalue().encode("utf8")

    def test_one_missing_store_does_not_block_refresh(self):
        result = build(self.csv_for(self.stores[:-1]))
        self.assertEqual(len(result["stores"]), len(self.stores) - 1)
        self.assertEqual(result["unavailableStoreIds"], [self.stores[-1]["id"]])

    def test_large_drop_is_rejected(self):
        with self.assertRaises(ValueError):
            build(self.csv_for(self.stores[:1]))


if __name__ == "__main__":
    unittest.main()
