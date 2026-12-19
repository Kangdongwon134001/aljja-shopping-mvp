import copy
import json
import unittest
from pathlib import Path

from evaluate_web_pilot import evaluate, wilson

TEMPLATE = Path(__file__).resolve().parents[1] / "docs/research/web-pilot-template.json"


class PilotTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(TEMPLATE.read_text(encoding="utf8"))

    def test_missing_does_not_become_zero(self):
        result = evaluate(self.data)
        self.assertIsNone(result["economic_balance"])
        self.assertIsNone(result["page_rpm_net"])
        self.assertTrue(result["missing"])

    def test_complete_balance_and_rates(self):
        data = copy.deepcopy(self.data)
        data["period"] = "2026-11"
        for group in ("traffic", "ads", "affiliate", "stores", "finance"):
            data[group] = dict.fromkeys(data[group], 0)
            data["sources"][group] = "시험 집계"
        data["traffic"].update(unique_visitors=100, activated_visitors=20, retention_eligible=10, retained_30d=4)
        data["ads"].update(page_views=1000, revenue_net=500)
        data["affiliate"].update(matched_clicks=10, converting_clicks=2, revenue_net=100)
        data["stores"].update(qualified_contacts=5, paid_from_contacts=1, active_paid=1, revenue_net=30000)
        data["finance"].update(hosting=100, acquisition=200, unpaid_owner_hours=2, owner_hour_value=15000,
                               new_paid_activations=2, paid_acquisition_spend=200)
        result = evaluate(data)
        self.assertEqual(result["page_rpm_net"], 500)
        self.assertEqual(result["paid_activation_cac"], 100)
        self.assertEqual(result["economic_balance"], 300)
        self.assertEqual(result["rates"]["activation"]["rate"], .2)
        self.assertEqual(result["warnings"], [])

    def test_invalid_counts_and_uncertainty(self):
        self.data["traffic"].update(unique_visitors=5, activated_visitors=6)
        with self.assertRaises(ValueError):
            evaluate(self.data)
        self.assertIsNone(wilson(0, 0))
        self.assertGreater(wilson(0, 100)[1], .03)
        self.data["traffic"].update(unique_visitors=-1, activated_visitors=0)
        with self.assertRaises(ValueError):
            evaluate(self.data)


if __name__ == "__main__":
    unittest.main()
