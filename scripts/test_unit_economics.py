import json
import unittest
from pathlib import Path

from evaluate_unit_economics import ROOT, calculate


class UnitEconomicsTests(unittest.TestCase):
    def setUp(self):
        self.inputs = json.loads((ROOT / "docs/research/unit-economics-assumptions.json").read_text(encoding="utf8"))

    def test_example_is_reproducible(self):
        result = calculate(self.inputs)
        self.assertEqual(result["monthly_revenue_krw"], 24000)
        self.assertEqual(result["monthly_cost_including_time_krw_low_high"], [432000, 632000])
        self.assertEqual(result["monthly_balance_before_other_costs_krw_low_high"], [-608000, -408000])

    def test_store_fees_and_zero_valid_samples(self):
        result = calculate({**self.inputs, "paying_stores": 5, "assumed_valid_rate": 0})
        self.assertEqual(result["monthly_store_fees_krw"], 100000)
        self.assertIsNone(result["cost_per_valid_observation_krw_low_high"])

    def test_invalid_rates(self):
        with self.assertRaises(ValueError):
            calculate({**self.inputs, "net_commission_rate": 1.1})


if __name__ == "__main__":
    unittest.main()
