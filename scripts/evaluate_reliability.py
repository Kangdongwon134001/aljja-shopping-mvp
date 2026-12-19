"""Illustrative reliability and experiment-size calculations, not measured rates."""
import argparse
import json
import math
from pathlib import Path
from statistics import NormalDist


def basket_probability(p, n):
    if not 0 <= p <= 1 or n < 1:
        raise ValueError("p must be 0–1 and n must be positive")
    # Frechet bounds for equal marginal probabilities, without independence.
    return {"independent": p ** n, "lower_bound": max(0, 1 - n * (1 - p)) if n * (1 - p) < 1 - 1e-12 else 0,
            "upper_bound": p}


def wilson(successes, n, z=1.96):
    if n <= 0 or not 0 <= successes <= n:
        raise ValueError("invalid sample")
    p = successes / n
    denominator = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denominator
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denominator
    return [center - half, center + half]


def sample_per_arm(p0, p1, z_alpha=NormalDist().inv_cdf(0.975), z_power=NormalDist().inv_cdf(0.8)):
    if not 0 < p0 < 1 or not 0 < p1 < 1 or p0 == p1:
        raise ValueError("two distinct probabilities between 0 and 1 required")
    pooled = (p0 + p1) / 2
    numerator = (z_alpha * math.sqrt(2 * pooled * (1 - pooled)) +
                 z_power * math.sqrt(p0 * (1 - p0) + p1 * (1 - p1))) ** 2
    return math.ceil(numerator / (p1 - p0) ** 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    stock = [{"item_probability": p, "items": n, **basket_probability(p, n)}
             for p in (0.8, 0.9, 0.95, 0.99) for n in (3, 5, 10)]
    decision = [{"failure_probability": q, "expected_incremental_krw": (1-q)*1800 - q*4000}
                for q in (0.1, 0.25, 0.5)]
    result = {"kind": "hypothetical_not_observed", "stock_scenarios": stock,
              "risk_example": {"success_gain_krw": 1800, "failure_loss_krw": 4000,
                               "break_even_failure_probability": 1800 / 5800,
                               "scenarios": decision},
              "wilson_95_examples": [{"success": x, "n": n, "interval": wilson(x, n)}
                                     for x, n in ((27, 30), (216, 240))],
              "ad_experiment": {"baseline_rate": 0.05, "target_rate": 0.07,
                                "approx_users_per_arm": sample_per_arm(0.05, 0.07),
                                "alpha": 0.05, "power": 0.8}}
    output = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8")
    else:
        print(output)


if __name__ == "__main__":
    main()
