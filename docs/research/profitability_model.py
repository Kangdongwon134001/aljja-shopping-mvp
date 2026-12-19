"""Aljja conditional operating model. All rates and volumes are assumptions.

Run with Python 3.12: python profitability_model.py [--stores 80]
Amounts exclude VAT where recoverable. This is not a forecast.
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass, replace
from decimal import Decimal as D, ROUND_CEILING, ROUND_HALF_UP
import json


@dataclass(frozen=True)
class Inputs:
    mau: int = 10_000
    dau: int = 2_000
    days: int = 30
    ad_opportunities_per_dau: int = 2
    impression_rate: D = D("0.80")
    net_ecpm: D = D("3000")
    affiliate_click_rate: D = D("0.15")
    affiliate_conversion: D = D("0.03")
    eligible_order: D = D("35000")
    affiliate_rate: D = D("0.03")
    paying_stores: int = 80
    monthly_price_including_vat: D = D("33000")
    vat: D = D("0.10")
    pg_rate: D = D("0.034")
    hourly_cost: D = D("15000")
    support_hours_per_store: D = D("0.25")
    monthly_store_churn: D = D("0.05")
    sales_hours_per_new_store: D = D("2.5")
    base_operations_hours: D = D("60")
    server_and_admin: D = D("300000")
    variable_per_mau: D = D("10")
    data_budget: D = D("200000")
    new_users_per_month: int = 300
    user_acquisition_cost: D = D("1000")
    pg_annual_ex_vat: D = D("100000")


def round_won(value: D) -> int:
    return int(value.quantize(D("1"), rounding=ROUND_HALF_UP))


def calculate(x: Inputs) -> dict:
    if min(x.mau, x.dau, x.days, x.paying_stores, x.new_users_per_month) < 0 or x.dau > x.mau:
        raise ValueError("Invalid user or store counts")
    if any(not D("0") <= v <= D("1") for v in (x.impression_rate, x.affiliate_click_rate,
            x.affiliate_conversion, x.affiliate_rate, x.pg_rate, x.monthly_store_churn)):
        raise ValueError("Rates must be between zero and one")
    if x.vat < 0 or min(x.net_ecpm, x.eligible_order, x.monthly_price_including_vat,
            x.hourly_cost, x.support_hours_per_store, x.sales_hours_per_new_store,
            x.base_operations_hours, x.server_and_admin, x.variable_per_mau, x.data_budget,
            x.user_acquisition_cost, x.pg_annual_ex_vat, x.ad_opportunities_per_dau) < 0:
        raise ValueError("Costs, prices and hours must be nonnegative")
    ads = D(x.dau * x.days * x.ad_opportunities_per_dau) * x.impression_rate * x.net_ecpm / 1000
    affiliate = D(x.mau) * x.affiliate_click_rate * x.affiliate_conversion * x.eligible_order * x.affiliate_rate
    net_price = x.monthly_price_including_vat / (1 + x.vat)
    pg_per_store = x.monthly_price_including_vat * x.pg_rate
    support_per_store = x.support_hours_per_store * x.hourly_cost
    sales_per_store = x.monthly_store_churn * x.sales_hours_per_new_store * x.hourly_cost
    contribution = net_price - pg_per_store - support_per_store - sales_per_store
    base = (x.base_operations_hours * x.hourly_cost + x.server_and_admin + D(x.mau) * x.variable_per_mau
            + x.data_budget + D(x.new_users_per_month) * x.user_acquisition_cost + x.pg_annual_ex_vat / 12)
    hurdle = base - ads - affiliate
    break_even = 0 if hurdle <= 0 else (int((hurdle / contribution).to_integral_value(rounding=ROUND_CEILING))
                                        if contribution > 0 else None)
    stores = D(x.paying_stores)
    revenue = ads + affiliate + stores * net_price
    costs = base + stores * (pg_per_store + support_per_store + sales_per_store)
    values = dict(ads=ads, affiliate=affiliate, store_net_revenue=stores * net_price,
        payment_fees=stores * pg_per_store, store_support=stores * support_per_store,
        replacement_sales=stores * sales_per_store, base_costs=base, revenue=revenue,
        costs=costs, operating_profit=revenue - costs, contribution_per_store=contribution,
        gap_before_stores=hurdle)
    return {**{k: round_won(v) for k, v in values.items()}, "break_even_stores": break_even}


def scenarios() -> dict:
    x = Inputs()
    return {"no_paying_stores": calculate(replace(x, paying_stores=0)),
            "64_paying_stores": calculate(replace(x, paying_stores=64)),
            "80_paying_stores": calculate(x),
            "half_hour_support": calculate(replace(x, support_hours_per_store=D("0.5"))),
            "one_hour_support": calculate(replace(x, support_hours_per_store=D("1"))),
            "half_price": calculate(replace(x, monthly_price_including_vat=D("16500"))),
            "no_ads_or_affiliate": calculate(replace(x, net_ecpm=D("0"), affiliate_rate=D("0"))),
            "double_acquisition_cost": calculate(replace(x, user_acquisition_cost=D("2000")))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stores", type=int, help="Number of paying stores")
    args = parser.parse_args()
    print(json.dumps(calculate(replace(Inputs(), paying_stores=args.stores)) if args.stores is not None
                     else scenarios(), ensure_ascii=False, indent=2))
