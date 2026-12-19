import unittest

from evaluate_pilot_baskets import costs


class PilotBasketTests(unittest.TestCase):
    def test_third_store_can_reduce_goods_cost(self):
        self.assertEqual(costs([(100, 200, 200), (200, 100, 200), (200, 200, 100)]),
                         (500, 400, 300))

    def test_redundant_store_has_no_extra_value(self):
        self.assertEqual(costs([(100, 100, 200), (200, 200, 100)]), (300, 200, 200))

    def test_requires_three_prices_for_each_product(self):
        for rows in ([], [(100, 200)]):
            with self.assertRaises(ValueError):
                costs(rows)


if __name__ == "__main__":
    unittest.main()
