"""Summarize a month of user-supplied web pilot aggregates without filling missing values."""
import argparse
import json
import math
import re
from pathlib import Path

GROUPS = {
    "traffic": ("unique_visitors", "activated_visitors", "retention_eligible", "retained_30d"),
    "ads": ("page_views", "revenue_net"),
    "affiliate": ("matched_clicks", "converting_clicks", "revenue_net"),
    "stores": ("qualified_contacts", "paid_from_contacts", "active_paid", "revenue_net"),
    "finance": ("other_revenue_net", "hosting", "data", "acquisition", "payment_fees",
                "other_costs", "unpaid_owner_hours", "owner_hour_value", "new_paid_activations",
                "paid_acquisition_spend"),
}
COUNTS = {"unique_visitors", "activated_visitors", "retention_eligible", "retained_30d",
          "page_views", "matched_clicks", "converting_clicks", "qualified_contacts",
          "paid_from_contacts", "active_paid", "new_paid_activations"}
SIGNED = {"revenue_net", "other_revenue_net"}


def wilson(successes, trials):
    if not trials:
        return None
    z = 1.959963984540054
    p = successes / trials
    center = (p + z*z/(2*trials)) / (1 + z*z/trials)
    margin = z * math.sqrt(p*(1-p)/trials + z*z/(4*trials*trials)) / (1 + z*z/trials)
    return [max(0, center-margin), min(1, center+margin)]


def evaluate(data):
    if not isinstance(data, dict):
        raise ValueError("입력은 JSON 객체여야 합니다.")
    period = data.get("period")
    if period is not None and (not isinstance(period, str) or not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", period)):
        raise ValueError("period는 YYYY-MM 또는 null이어야 합니다.")
    values, missing, warnings = {}, [], []
    sources = data.get("sources", {})
    if not isinstance(sources, dict):
        raise ValueError("sources는 객체여야 합니다.")
    if any(value is not None and not isinstance(value, str) for value in sources.values()):
        raise ValueError("출처는 문자열 또는 null이어야 합니다.")
    for group, fields in GROUPS.items():
        supplied = data.get(group, {})
        if not isinstance(supplied, dict):
            raise ValueError(f"{group}은 객체여야 합니다.")
        values[group] = {}
        for field in fields:
            value = supplied.get(field)
            if value is None:
                missing.append(f"{group}.{field}")
            elif (isinstance(value, bool) or not isinstance(value, (int, float)) or
                  not math.isfinite(value) or (field not in SIGNED and value < 0) or
                  (field in COUNTS and int(value) != value)):
                raise ValueError(f"{group}.{field} 값이 유효하지 않습니다.")
            values[group][field] = value
        if any(v is not None for v in values[group].values()) and not str(sources.get(group) or "").strip():
            warnings.append(f"{group} 자료 출처가 없습니다.")
    def pair(group, numerator, denominator):
        a, b = values[group][numerator], values[group][denominator]
        if a is not None and b is not None and a > b:
            raise ValueError(f"{group}.{numerator}가 {denominator}보다 큽니다.")
        return None if a is None or b is None else {"rate": a/b if b else None, "wilson95": wilson(a,b)}
    rates = {
        "activation": pair("traffic", "activated_visitors", "unique_visitors"),
        "retention_30d": pair("traffic", "retained_30d", "retention_eligible"),
        "affiliate_conversion": pair("affiliate", "converting_clicks", "matched_clicks"),
        "store_conversion": pair("stores", "paid_from_contacts", "qualified_contacts"),
    }
    a, f = values["ads"], values["finance"]
    rpm = (a["revenue_net"] / a["page_views"] * 1000
           if a["revenue_net"] is not None and a["page_views"] else None)
    cac = (f["paid_acquisition_spend"] / f["new_paid_activations"]
           if f["paid_acquisition_spend"] is not None and f["new_paid_activations"] else None)
    revenue = [values[g]["revenue_net"] for g in ("ads", "affiliate", "stores")] + [f["other_revenue_net"]]
    costs = [f[k] for k in ("hosting", "data", "acquisition", "payment_fees", "other_costs")]
    labor = (f["unpaid_owner_hours"] * f["owner_hour_value"]
             if f["unpaid_owner_hours"] is not None and f["owner_hour_value"] is not None else None)
    net = sum(revenue) - sum(costs) if all(v is not None for v in revenue + costs) else None
    if period is None:
        warnings.append("관측 월이 없습니다.")
    # Evidence references are user supplied and have not been independently verified.
    return {"kind": "user_supplied_unverified", "period": period, "missing": missing, "warnings": warnings,
            "rates": rates, "page_rpm_net": rpm, "paid_activation_cac": cac,
            "operating_balance_before_unpaid_labor": net, "unpaid_labor_value": labor,
            "economic_balance": net-labor if net is not None and labor is not None else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        result = evaluate(json.loads(args.input.read_text(encoding="utf8")))
    except (ValueError, OSError) as error:
        parser.error(str(error))
    text = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    if args.output:
        args.output.write_text(text, encoding="utf8")
    else:
        print(text, end="")


if __name__ == "__main__":
    main()
