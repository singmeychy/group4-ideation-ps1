"""Forecast one proposal.

  python -m tools.run examples/campus_career_fair.json
  python -m tools.run examples/campus_career_fair.json --codes 400   # staff's own number of codes
"""
import argparse
import json
import sys
from pathlib import Path

from app import model, schema

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_HISTORY = ROOT / "data" / "past_events.csv"


def yn(b):
    return "Y" if b else "-"


def print_result(result, codes=None):
    if result["status"] != "ok":
        print(model.explain(result))
        return
    r = result
    n = r["suggested_codes"] if codes is None else codes
    c = model.cost_forecast(n, r["use_rate"], r["avg_discount"], r["close_count"])
    print("FORECAST: EXPECTED COST  (codes x use rate x avg discount)")
    print(f"  Codes            : {n:,}   ({'suggested' if codes is None else 'entered by staff'})")
    print(f"  Expected cost    : ${c['expected_cost']:,.2f}")
    print(f"  Range            : ${c['low']:,} - ${c['high']:,}   (+/-{c['range_pct']:.0%}, {r['close_count']} of 3 close)")
    print(f"  Low confidence   : {str(c['low_confidence']).lower()}")
    print(f"  Use rate         : {r['use_rate']:.1%}")
    print(f"  Avg discount     : ${r['avg_discount']:.2f} per used code")
    print("\nSTARTING POINT  (average cost per guest of the 3 events x expected guests)")
    print(f"  Suggested budget : ${r['budget']:,.0f}   (unrounded {r['budget']:.2f})")
    print(f"  Range            : ${r['range_low']:,} - ${r['range_high']:,}")
    print(f"  Suggested codes  : {r['suggested_codes']:,}   (budget / (use rate x avg discount), rounded down)")
    print("\n3 closest past events   (matches: type / band / audience / booth)")
    print(f"  {'event':<9}{'type':<12}{'guests':>7} {'band':<10}{'booth':<6}{'audience':<24}{'match':<10}{'cost':>9}{'$/guest':>9}{'issued':>8}{'claimed':>8}{'use':>6}{'$/code':>8}")
    for n in r["neighbours"]:
        m = n["matches"]
        flags = f"{yn(m['event_type'])}{yn(m['guest_band'])}{yn(m['audience'])}{yn(m['booth'])} {n['match_count']}/4"
        print(f"  {n['event_id']:<9}{n['event_type']:<12}{n['guests']:>7} {n['guest_band']:<10}{str(n['booth']).lower():<6}"
              f"{';'.join(n['audience']):<24}{flags:<10}{n['total_discount_cost']:>9.2f}{n['cost_per_guest']:>9.4f}"
              f"{n['codes_issued']:>8}{n['codes_claimed']:>8}{n['use_rate']:>6.0%}{n['avg_discount']:>8.2f}")
    print("\n" + model.explain(r, codes))


def main(argv=None):
    ap = argparse.ArgumentParser(description="EventDesk promo-code budget forecast")
    ap.add_argument("proposal", help="proposal JSON file")
    ap.add_argument("--history", default=str(DEFAULT_HISTORY))
    ap.add_argument("--codes", type=int, help="staff's own number of codes; recalculates expected cost")
    args = ap.parse_args(argv)

    try:
        history = schema.load_history(args.history)
    except (FileNotFoundError, schema.HistoryError) as ex:
        print(f"STOP: {ex}")
        return 2

    data = json.loads(Path(args.proposal).read_text(encoding="utf-8"))
    check = schema.check_proposal(data)
    print(f"Proposal: {data.get('event_name', '(no name)')}")
    for n in check["notes"]:
        print(f"  note: {n}")
    if check["missing_form"]:
        print(f"  warning: form fields missing (not used in the forecast): {check['missing_form']}")
    if check["missing"]:
        print(f"Cannot forecast. Missing forecast field(s): {check['missing']}")
        return 1
    if check["errors"]:
        print("Cannot forecast. Invalid value(s):\n  " + "\n  ".join(check["errors"]))
        return 1

    fi = check["forecast_input"]
    print(f"  {fi['event_type']}, {fi['expected_guests']} guests ({model.guest_band(fi['expected_guests'])}), "
          f"audience {fi['audience']}, booth {str(fi['booth']).lower()}, {fi['code_type']}\n")
    print_result(model.forecast(fi, history), args.codes)
    return 0


if __name__ == "__main__":
    sys.exit(main())
