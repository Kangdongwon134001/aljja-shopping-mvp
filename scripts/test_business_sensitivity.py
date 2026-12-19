import json
import unittest
from pathlib import Path

from evaluate_business_sensitivity import calculate


class BusinessSensitivityTest(unittest.TestCase):
    def setUp(self):
        path = Path(__file__).resolve().parents[1] / "docs/research/deep-business-assumptions.json"
        self.inputs = json.loads(path.read_text(encoding="utf8"))

    def test_base_case(self):
        result = calculate(self.inputs)
        self.assertAlmostEqual(result["revenue_krw"], 335250)
        self.assertAlmostEqual(result["profit_krw"], -964750)
        self.assertEqual(result["break_even_monthly_users"], 51010)

    def test_manual_and_merchant(self):
        result = calculate(self.inputs)
        self.assertEqual(result["manual_replaces_operator_hours"][1]["hours"], 200)
        self.assertAlmostEqual(result["manual_replaces_operator_hours"][1]["profit_krw"], -3064750)
        self.assertAlmostEqual(result["merchant_incrementality_break_even"], 0.5)
        self.assertEqual([r["incremental_profit_krw"] for r in result["merchant_scenarios"]],
                         [-150000, 0, 150000])

    def test_no_positive_contribution(self):
        self.inputs["ecpm_krw"] = 0
        self.inputs["commission_rate"] = 0
        self.assertIsNone(calculate(self.inputs)["break_even_monthly_users"])

    def test_invalid_rates(self):
        self.inputs["impression_rate"] = 1.1
        with self.assertRaises(ValueError):
            calculate(self.inputs)


if __name__ == "__main__":
    unittest.main()
