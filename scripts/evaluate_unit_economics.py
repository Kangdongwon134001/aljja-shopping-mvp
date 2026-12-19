"""Calculate an illustrative monthly scenario. Inputs are assumptions, not observed revenue."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def calculate(a):
    rates = ("affiliate_click_rate_per_user", "affiliate_purchase_rate_per_click", "net_commission_rate", "assumed_valid_rate")
    if any(not 0 <= a[key] <= 1 for key in rates) or any(isinstance(v, (int, float)) and v < 0 for v in a.values()):
        raise ValueError("비율은 0~1, 나머지 수치는 0 이상이어야 합니다")
    if a["hours_per_visit_low"] > a["hours_per_visit_high"]:
        raise ValueError("시간 범위를 확인하세요")
    users = a["monthly_active_users"]
    ads = users * a["pageviews_per_user"] * a["ad_page_rpm_krw"] / 1000
    orders = users * a["affiliate_click_rate_per_user"] * a["affiliate_purchase_rate_per_click"]
    affiliate = orders * a["eligible_order_value_krw"] * a["net_commission_rate"]
    fees = a["paying_stores"] * a["monthly_fee_per_store_krw"]
    visits = a["visits_per_month"]
    cash = visits * a["travel_cost_per_visit_krw"]
    costs = [cash + visits * a["hours_per_visit_" + edge] * a["hourly_time_value_krw"] for edge in ("low", "high")]
    valid = visits * a["attempts_per_visit"] * a["assumed_valid_rate"]
    return {"kind": "illustrative_not_forecast", "monthly_ad_krw": round(ads), "expected_eligible_orders": round(orders, 2),
        "monthly_affiliate_krw": round(affiliate), "monthly_store_fees_krw": round(fees),
        "monthly_revenue_krw": round(ads + affiliate + fees), "monthly_travel_cash_krw": round(cash),
        "monthly_cost_including_time_krw_low_high": [round(x) for x in costs],
        "assumed_valid_observations": round(valid, 2),
        "cost_per_valid_observation_krw_low_high": [round(x / valid) for x in costs] if valid else None,
        "monthly_balance_before_other_costs_krw_low_high": [round(ads + affiliate + fees - x) for x in reversed(costs)]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "docs/research/unit-economics-assumptions.json")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    result = json.dumps(calculate(json.loads(args.input.read_text(encoding="utf8"))), indent=2, ensure_ascii=False)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf8")
    print(result)
