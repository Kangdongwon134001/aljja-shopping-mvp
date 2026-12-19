import unittest
from store_pool import ORIGIN, distance_km, summarize


class StorePoolTests(unittest.TestCase):
    def test_origin_and_distance(self):
        self.assertAlmostEqual(distance_km(*ORIGIN), 0)
        self.assertAlmostEqual(distance_km(ORIGIN[0] + 1, ORIGIN[1]), 111.195, places=2)

    def test_deduplicates_addresses_without_claiming_contracts(self):
        rows = [{"category": "슈퍼마켓", "lat": ORIGIN[0], "lng": ORIGIN[1], "address": address}
                for address in ("시흥로 1", "시흥로1")]
        self.assertEqual(summarize(rows, 1)["슈퍼마켓"], {"records": 2, "unique_addresses": 1})


if __name__ == "__main__":
    unittest.main()
