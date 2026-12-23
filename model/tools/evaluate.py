"""Leave-one-out accuracy test.  SYNTHETIC DATA, NOT REAL ACCURACY.

Hide one event, forecast it from the rest with the unchanged rules, repeat for
every event. Two forecasts are tested:
  (a) starting point: suggested budget from guests
      baseline (a): average cost per guest of ALL other same-code_type events x guests
  (b) expected cost: the event's real codes_issued x use rate x avg discount of the 3 closest
      baseline (b): real codes_issued x average use rate x average discount of ALL other
                    same-code_type events (no KNN)
Both KNN forecasts use the same +/- range rule. Baselines have no range.

  python -m tools.evaluate
"""
import argparse
import csv
import statistics
import sys
from pathlib import Path

from app import model, schema

ROOT = Path(__file__).resolve().parent.parent
LABEL = "synthetic data, not real accuracy"


def err_pct(pred, actual):
    return round(abs(pred - actual) / actual * 100, 1)


def baseline(target, others):
    pool = [e for e in others if e["code_type"] == target["code_type"]]
    if not pool:
        return None
    per_guest = model.mean([e["total_discount_cost"] / e["guests"] for e in pool])
    use = model.mean([e["codes_claimed"] / e["codes_issued"] for e in pool])
    disc = model.mean([e["total_discount_cost"] / e["codes_claimed"] for e in pool])
    return {"budget": per_guest * target["guests"], "use_rate": use,
            "cost": model.expected_cost(target["codes_issued"], use, disc)}


def leave_one_out(events, grouping):
    rows = []
    for i, t in enumerate(events):
        others = events[:i] + events[i + 1:]
        proposal = {"event_type": t["event_type"], "expected_guests": t["guests"], "audience": t["audience"],
                    "booth": t["booth"], "code_type": t["code_type"]}
        r = model.forecast(proposal, others)
        b = baseline(t, others)
        actual = t["total_discount_cost"]
        actual_use = t["codes_claimed"] / t["codes_issued"]
        row = {"row_type": "event", "grouping": grouping, "scope": t["event_type"], "event_id": t["event_id"],
               "source": t.get("source", ""), "event_type": t["event_type"], "guests": t["guests"],
               "code_type": t["code_type"], "codes_issued": t["codes_issued"], "actual_cost": round(actual, 2),
               "actual_use_rate": round(actual_use, 4), "knn_status": r["status"], "note": LABEL}
        if r["status"] == "ok":
            c = model.cost_forecast(t["codes_issued"], r["use_rate"], r["avg_discount"], r["close_count"])
            row.update(close_count=r["close_count"], low_confidence=r["low_confidence"],
                       neighbours=" ".join(n["event_id"] for n in r["neighbours"]),
                       a_budget=round(r["budget"], 2), a_low=r["range_low"], a_high=r["range_high"],
                       a_in_range=r["range_low"] <= actual <= r["range_high"], a_error_pct=err_pct(r["budget"], actual),
                       b_cost=round(c["expected_cost"], 2), b_low=c["low"], b_high=c["high"],
                       b_in_range=c["low"] <= actual <= c["high"], b_error_pct=err_pct(c["expected_cost"], actual),
                       knn_use_rate=round(r["use_rate"], 4), use_rate_error_pts=round(abs(r["use_rate"] - actual_use) * 100, 1))
        if b:
            row.update(base_a_budget=round(b["budget"], 2), base_a_error_pct=err_pct(b["budget"], actual),
                       base_b_cost=round(b["cost"], 2), base_b_error_pct=err_pct(b["cost"], actual),
                       base_use_rate=round(b["use_rate"], 4),
                       base_use_rate_error_pts=round(abs(b["use_rate"] - actual_use) * 100, 1))
        rows.append(row)
    return rows


def med(rows, key):
    v = [r[key] for r in rows if key in r]
    return round(statistics.median(v), 1) if v else None


def avg(rows, key):
    v = [r[key] for r in rows if key in r]
    return round(model.mean(v), 1) if v else None


def summarise(rows, grouping, scope):
    ok = [r for r in rows if r["knn_status"] == "ok"]
    s = {"row_type": "summary", "grouping": grouping, "scope": scope, "events": len(rows),
         "forecasts": len(ok), "not_enough_data": len(rows) - len(ok), "note": LABEL}
    if ok:
        s.update(low_confidence=sum(r["low_confidence"] for r in ok),
                 a_in_range=sum(r["a_in_range"] for r in ok), b_in_range=sum(r["b_in_range"] for r in ok))
    s.update(a_knn_median_error_pct=med(ok, "a_error_pct"), a_base_median_error_pct=med(rows, "base_a_error_pct"),
             b_knn_median_error_pct=med(ok, "b_error_pct"), b_base_median_error_pct=med(rows, "base_b_error_pct"),
             knn_mean_use_rate_error_pts=avg(ok, "use_rate_error_pts"),
             base_mean_use_rate_error_pts=avg(rows, "base_use_rate_error_pts"))
    return s


def fmt(v, suffix=""):
    return "-" if v is None else f"{v}{suffix}"


def print_table(title, summaries):
    print(f"\n{title}")
    print(f"  {'':<13}{'':>4}{'':>8} | {'(a) starting point from guests':^30} | {'(b) expected cost, real codes':^30} | {'use rate error':^16}")
    print(f"  {'scope':<13}{'n':>4}{'lowconf':>8} | {'in range':>9}{'KNN err':>10}{'base err':>11} | "
          f"{'in range':>9}{'KNN err':>10}{'base err':>11} | {'KNN':>7}{'base':>9}")
    for s in summaries:
        f = s["forecasts"]
        a_in = f"{s['a_in_range']}/{f}" if f else "-"
        b_in = f"{s['b_in_range']}/{f}" if f else "-"
        print(f"  {s['scope']:<13}{s['events']:>4}{fmt(s.get('low_confidence')):>8} | "
              f"{a_in:>9}{fmt(s['a_knn_median_error_pct'], '%'):>10}{fmt(s['a_base_median_error_pct'], '%'):>11} | "
              f"{b_in:>9}{fmt(s['b_knn_median_error_pct'], '%'):>10}{fmt(s['b_base_median_error_pct'], '%'):>11} | "
              f"{fmt(s['knn_mean_use_rate_error_pts'], 'pt'):>7}{fmt(s['base_mean_use_rate_error_pts'], 'pt'):>9}")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--history", default=str(ROOT / "data" / "past_events.csv"))
    ap.add_argument("--out", default=str(ROOT / "data" / "evaluation.csv"))
    args = ap.parse_args(argv)
    try:
        events = schema.load_history(args.history)
    except (FileNotFoundError, schema.HistoryError) as ex:
        print(f"STOP: {ex}")
        return 2
    originals = [e for e in events if e.get("source") == "original"]

    runs = [
        ("all events (history: all)", leave_one_out(events, "all events (history: all)")),
        ("22 original events (history: all)",
         [r for r in leave_one_out(events, "22 original events (history: all)") if r["source"] == "original"]),
        ("22 original events (history: originals only)", leave_one_out(originals, "22 original events (history: originals only)")),
    ]

    print(f"LEAVE-ONE-OUT EVALUATION  --  {LABEL.upper()}")
    print("in range = actual cost inside the KNN range | err = median |forecast - actual| / actual | "
          "use rate error = mean, in points")
    print("base = average of ALL other events with the same code_type, no KNN, no range")
    all_rows, all_summaries = [], []
    for name, rows in runs:
        types = [t for t in schema.EVENT_TYPES if any(r["event_type"] == t for r in rows)]
        sums = [summarise(rows, name, "OVERALL")] + [summarise([r for r in rows if r["event_type"] == t], name, t) for t in types]
        print_table(name, sums)
        all_rows += rows
        all_summaries += sums

    cols = []
    for r in all_summaries + all_rows:
        cols += [k for k in r if k not in cols]
    with open(args.out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(all_summaries + all_rows)
    print(f"\nSaved {len(all_summaries)} summary rows and {len(all_rows)} event rows to {Path(args.out).name} ({LABEL})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
