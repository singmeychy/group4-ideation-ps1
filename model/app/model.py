"""Forecast maths. Pure functions on plain dicts and lists, no imports beyond
the standard library, so each function ports line by line to TypeScript.

proposal = {event_type, expected_guests, audience: [..], booth, code_type}
event    = {event_id, event_type, guests, audience: [..], booth, code_type,
            codes_issued, codes_claimed, total_discount_cost, ...}
"""
import math

K = 3
FEATURES = 4  # event_type, guest band, audience overlap, booth
CLOSE_MIN_MATCHES = 3  # 3 or 4 of 4 matches (75%+) counts as close
GUEST_BANDS = ["under 100", "100-299", "300-999", "1000+"]


def guest_band(guests):
    if guests < 100:
        return "under 100"
    if guests < 300:
        return "100-299"
    if guests < 1000:
        return "300-999"
    return "1000+"


def match_details(proposal, event):
    """The 4 comparisons, each True (match) or False."""
    return {
        "event_type": proposal["event_type"] == event["event_type"],
        "guest_band": guest_band(proposal["expected_guests"]) == guest_band(event["guests"]),
        "audience": len(set(proposal["audience"]) & set(event["audience"])) > 0,
        "booth": proposal["booth"] == event["booth"],
    }


def nearest_events(proposal, history, k=K):
    """K closest past events with the same code_type, by Hamming distance.
    Ties: closest guest count, then event_id. Returns None if fewer than k."""
    pool = [e for e in history if e["code_type"] == proposal["code_type"]]
    if len(pool) < k:
        return None
    scored = []
    for e in pool:
        m = match_details(proposal, e)
        matches = sum(1 for v in m.values() if v)
        scored.append({"event": e, "matches": m, "match_count": matches, "distance": FEATURES - matches})
    scored.sort(key=lambda s: (s["distance"], abs(s["event"]["guests"] - proposal["expected_guests"]), s["event"]["event_id"]))
    return scored[:k]


def round_to_10(x):
    """Nearest $10, halves round up (not banker's rounding)."""
    return math.floor(x / 10 + 0.5) * 10


def range_pct(close_count):
    if close_count == 3:
        return 0.20
    if close_count >= 1:
        return 0.30
    return 0.40


def budget_range(budget, close_count):
    pct = range_pct(close_count)
    return round_to_10(budget * (1 - pct)), round_to_10(budget * (1 + pct)), pct


def expected_cost(codes, use_rate, avg_discount):
    """Cost for any number of codes (staff can enter their own)."""
    return codes * use_rate * avg_discount


def cost_forecast(codes, use_rate, avg_discount, close_count):
    """Main forecast: expected cost for a number of codes, with the same +/- rule."""
    cost = expected_cost(codes, use_rate, avg_discount)
    low, high, pct = budget_range(cost, close_count)
    return {"codes": codes, "expected_cost": cost, "low": low, "high": high, "range_pct": pct,
            "low_confidence": close_count == 0}


def mean(values):
    return sum(values) / len(values)


def forecast(proposal, history, k=K):
    near = nearest_events(proposal, history, k)
    if near is None:
        same = sum(1 for e in history if e["code_type"] == proposal["code_type"])
        return {"status": "not_enough_data", "code_type": proposal["code_type"], "events_available": same, "needed": k}

    rows = []
    for s in near:
        e = s["event"]
        rows.append({
            "event_id": e["event_id"],
            "event_name": e.get("event_name", ""),
            "event_type": e["event_type"],
            "guests": e["guests"],
            "guest_band": guest_band(e["guests"]),
            "audience": list(e["audience"]),
            "booth": e["booth"],
            "matches": s["matches"],
            "match_count": s["match_count"],
            "distance": s["distance"],
            "close": s["match_count"] >= CLOSE_MIN_MATCHES,
            "total_discount_cost": e["total_discount_cost"],
            "codes_issued": e["codes_issued"],
            "codes_claimed": e["codes_claimed"],
            "cost_per_guest": e["total_discount_cost"] / e["guests"],
            "use_rate": e["codes_claimed"] / e["codes_issued"],
            "avg_discount": e["total_discount_cost"] / e["codes_claimed"],
        })

    budget = mean([r["cost_per_guest"] for r in rows]) * proposal["expected_guests"]
    close_count = sum(1 for r in rows if r["close"])
    low, high, pct = budget_range(budget, close_count)
    use_rate = mean([r["use_rate"] for r in rows])
    avg_discount = mean([r["avg_discount"] for r in rows])
    codes = math.floor(budget / (use_rate * avg_discount))
    main = cost_forecast(codes, use_rate, avg_discount, close_count)
    return {
        "status": "ok",
        "code_type": proposal["code_type"],
        "expected_guests": proposal["expected_guests"],
        "budget": budget,
        "range_low": low,
        "range_high": high,
        "range_pct": pct,
        "close_count": close_count,
        "low_confidence": close_count == 0,
        "use_rate": use_rate,
        "avg_discount": avg_discount,
        "suggested_codes": codes,
        "expected_cost": main["expected_cost"],
        "expected_cost_low": main["low"],
        "expected_cost_high": main["high"],
        "neighbours": rows,
    }


def explain(result, codes=None):
    """One plain sentence. codes = staff's own number of codes, if entered."""
    if result["status"] != "ok":
        return (f"Not enough data: only {result['events_available']} past {result['code_type']} events, "
                f"need {result['needed']}, so no forecast.")
    n = result["suggested_codes"] if codes is None else codes
    c = cost_forecast(n, result["use_rate"], result["avg_discount"], result["close_count"])
    whose = "suggested" if codes is None else "entered"
    conf = " Low confidence: none of them is a close match." if result["low_confidence"] else ""
    return (f"In the 3 most similar past {result['code_type']} events ({result['close_count']} of 3 close matches) "
            f"{result['use_rate']:.0%} of codes were used at about ${result['avg_discount']:.2f} each, so "
            f"{n} {whose} codes should cost about ${c['expected_cost']:.0f} (${c['low']}-${c['high']}).{conf}")
