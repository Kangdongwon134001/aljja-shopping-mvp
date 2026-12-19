import unittest
from dataclasses import replace
from decimal import Decimal as D
from profitability_model import Inputs, calculate, scenarios


class ProfitabilityTests(unittest.TestCase):
    def test_original_revenue(self):
        result = calculate(Inputs())
        self.assertEqual(result["ads"], 288000)
        self.assertEqual(result["affiliate"], 47250)

    def test_profit_and_break_even(self):
        x = Inputs()
        self.assertEqual(calculate(x)["operating_profit"], 387157)
        self.assertEqual(calculate(x)["break_even_stores"], 64)
        self.assertLess(calculate(replace(x, paying_stores=63))["operating_profit"], 0)
        self.assertGreater(calculate(replace(x, paying_stores=64))["operating_profit"], 0)

    def test_cost_and_price_sensitivity(self):
        s = scenarios()
        self.assertEqual(s["no_paying_stores"]["operating_profit"], -1473083)
        self.assertEqual(s["half_hour_support"]["operating_profit"], 87157)
        self.assertEqual(s["one_hour_support"]["operating_profit"], -512843)
        self.assertLess(s["half_price"]["operating_profit"], 0)
        self.assertEqual(s["no_ads_or_affiliate"]["operating_profit"], 51907)

    def test_no_positive_contribution(self):
        self.assertIsNone(calculate(replace(Inputs(), monthly_price_including_vat=D("0")))["break_even_stores"])

    def test_reject_invalid_inputs(self):
        with self.assertRaises(ValueError):
            calculate(replace(Inputs(), dau=10001))
        with self.assertRaises(ValueError):
            calculate(replace(Inputs(), paying_stores=-1))


if __name__ == "__main__":
    unittest.main()
