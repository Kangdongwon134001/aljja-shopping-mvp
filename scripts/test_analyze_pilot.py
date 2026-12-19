import unittest

from analyze_pilot import FIELDS, summarize


def observation(**changes):
    row = dict.fromkeys(FIELDS, "")
    row.update(visit_id="v1", store_id="s1", sku_id="p1", observed_at="2026-12-18T14:00:00+09:00",
               price_krw="2500", quantity="1", price_type="regular", price_source="shelf_tag",
               stock_status="available", stock_source="shelf")
    row.update(changes)
    return row


class PilotTests(unittest.TestCase):
    def test_comparable_pair_and_missing_reference(self):
        checked = observation(verified_at="2026-12-18T14:10:00+09:00", verified_price_krw="2600",
                              verified_quantity="1", verified_price_type="regular", verified_price_source="receipt",
                              verified_stock_status="available", verified_stock_source="staff")
        result = summarize([checked, observation(sku_id="p2")])
        self.assertEqual(result["조사_시도"], 2)
        self.assertEqual(result["가격_비교쌍"], 1)
        self.assertEqual(result["가격_평균절대차_원"], 100)
        self.assertEqual(result["가격_일치율"], 0)
        self.assertEqual(result["재고_일치율"], 1)

    def test_different_conditions_and_late_stock_are_excluded(self):
        row = observation(verified_at="2026-12-18T14:20:00+09:00", verified_price_krw="2200",
                          verified_quantity="1", verified_price_type="member", verified_conditions="회원",
                          verified_price_source="staff", verified_stock_status="out", verified_stock_source="staff")
        result = summarize([row])
        self.assertIsNone(result["가격_일치율"])
        self.assertIsNone(result["재고_일치율"])

    def test_rejects_duplicate_and_unconfirmed_out(self):
        with self.assertRaises(ValueError):
            summarize([observation(), observation()])
        with self.assertRaises(ValueError):
            summarize([observation(stock_status="out", stock_source="shelf")])

    def test_empty_template_has_no_accuracy_estimate(self):
        self.assertIsNone(summarize([])["가격_확인율"])
        self.assertIsNone(summarize([])["재고_일치율"])


if __name__ == "__main__":
    unittest.main()
