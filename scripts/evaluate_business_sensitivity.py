"""Illustrative Aljja unit economics. No inputs are observed market results."""
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def calculate(a):
    rates = ("daily_to_monthly", "impression_rate", "affiliate_click_user_rate",
             "eligible_purchase_rate_per_click", "commission_rate")
    if any(not 0 <= a[k] <= 1 for k in rates) or any(
        isinstance(v, (int, float)) and v < 0 for v in a.values()
    ):
        raise ValueError("비율은 0~1, 나머지 수치는 0 이상이어야 합니다")
    users = a["monthly_users"]
    ad_per_user = (a["daily_to_monthly"] * a["days"] * a["ad_opportunities_per_daily_user"]
                   * a["impression_rate"] * a["ecpm_krw"] / 1000)
    affiliate_per_user = (a["affiliate_click_user_rate"] * a["eligible_purchase_rate_per_click"]
                          * a["order_value_krw"] * a["commission_rate"])
    contribution = ad_per_user + affiliate_per_user - a["variable_cost_per_user_krw"]
    other = a["server_krw"] + a["admin_krw"]
    fixed = other + a["operator_hours"] * a["hourly_cost_krw"]
    revenue = users * (ad_per_user + affiliate_per_user)
    costs = fixed + users * a["variable_cost_per_user_krw"]
    manual = []
    for label, times in (("price_once_daily", 1), ("price_four_daily", 4),
                         ("stock_every_15min_12h", 48)):
        checks = a["stores"] * a["products_per_store"] * times * a["days"]
        hours = checks * a["minutes_per_manual_check"] / 60
        labor = hours * a["hourly_cost_krw"]
        # Replace the original operator-hour budget to avoid double counting.
        total = other + labor + users * a["variable_cost_per_user_krw"]
        manual.append({"scenario": label, "checks": checks, "hours": hours,
                       "labor_krw": labor, "total_cost_krw": total,
                       "profit_krw": revenue - total})
    merchant = []
    uses = a["merchant_coupon_uses"]
    margin = a["merchant_gross_profit_before_discount_krw"] - a["merchant_variable_fulfillment_krw"]
    promotion = uses * a["merchant_coupon_discount_krw"] + a["merchant_ad_fee_krw"]
    for incremental_rate in (0.2, 0.5, 0.8):
        merchant.append({"incremental_share": incremental_rate,
                         "incremental_profit_krw": uses * incremental_rate * margin - promotion})
    lifetime = []
    for retention in (0.5, 0.7, 0.9):
        ltv = contribution / (1 - retention)
        lifetime.append({"monthly_retention": retention, "contribution_ltv_krw": ltv,
                         "ltv_minus_cac_krw": ltv - a["acquisition_cost_krw"]})
    return {"kind": "illustrative_not_forecast", "ad_krw": users * ad_per_user,
            "affiliate_krw": users * affiliate_per_user, "revenue_krw": revenue,
            "cost_krw": costs, "profit_krw": revenue - costs,
            "contribution_per_user_krw": contribution,
            "break_even_monthly_users": math.ceil(fixed / contribution) if contribution > 0 else None,
            "manual_replaces_operator_hours": manual, "retention_scenarios": lifetime,
            "merchant_scenarios": merchant,
            "merchant_incrementality_break_even": promotion / (uses * margin) if uses * margin > 0 else None}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "docs/research/deep-business-assumptions.json")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    result = json.dumps(calculate(json.loads(args.input.read_text(encoding="utf8"))),
                        ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf8")
    else:
        print(result)
