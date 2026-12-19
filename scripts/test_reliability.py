import unittest

from evaluate_reliability import basket_probability, sample_per_arm, wilson


class ReliabilityTest(unittest.TestCase):
    def test_basket_bounds(self):
        result = basket_probability(0.9, 5)
        self.assertAlmostEqual(result["independent"], 0.59049)
        self.assertAlmostEqual(result["lower_bound"], 0.5)
        self.assertEqual(basket_probability(0.9, 10)["lower_bound"], 0)

    def test_intervals_and_sample_size(self):
        low, high = wilson(27, 30)
        self.assertLess(low, 0.9)
        self.assertGreater(high, 0.9)
        self.assertEqual(sample_per_arm(0.05, 0.07), 2213)

    def test_invalid(self):
        with self.assertRaises(ValueError):
            basket_probability(1.1, 5)
        with self.assertRaises(ValueError):
            wilson(31, 30)
