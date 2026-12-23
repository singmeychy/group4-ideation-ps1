"""Build past_events.csv for the EventDesk forecast.  SYNTHETIC DATA.

Part 1: convert the 22 outcome rows of the data pack (outcomes.csv joined with
        EVENTS in eventdesk-synthetic-data/scripts/generate.py) to the forecast
        vocabulary.
Part 2: add invented events until every event type has at least 10 rows,
        using the same outcome logic as generate.py (fixed seed).

Run (from model/):  python -m tools.generate_history   (writes data/past_events.csv)
"""
import ast, csv, datetime as dt, math, random, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT.parent / "eventdesk-synthetic-data"
OUT = ROOT / "data" / "past_events.csv"
SEED = "eventdesk-history-v1"

TYPE_MAP = {"career_fair": "career-fair", "campus_event": "school", "concert": "festival",
            "community_cultural": "festival", "conference": "corporate",
            "sports": "other", "competition": "other", "other": "other"}
AUD_MAP = {"university_students": "students", "young_professionals": "young-pro",
           "general_public": "mixed", "families": "families", "business": "business"}
SCHEME_MAP = {"50% off up to $3": "pct50", "30% off up to $2": "pct30"}
CODE_TO_SCHEME = {"pct50": "50", "pct30": "30"}
TYPES = ["career-fair", "school", "festival", "corporate", "kol", "wedding", "other"]
BANDS = ["under 100", "100-299", "300-999", "1000+"]
COLUMNS = ["event_id", "event_name", "event_type", "event_date", "guests", "audience", "booth",
           "code_type", "codes_issued", "codes_claimed", "total_discount_cost", "source"]


def band(g):
    return BANDS[0] if g < 100 else BANDS[1] if g < 300 else BANDS[2] if g < 1000 else BANDS[3]


def load_pack_logic():
    """Pull EVENTS, BASE, RANGE, SCHEMES and outcome() out of generate.py without
    importing it (its top-level imports need reportlab, which we don't need)."""
    src = (PACK / "scripts" / "generate.py").read_text(encoding="utf-8")
    keep = []
    for node in ast.parse(src).body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", None) in {"EVENTS", "BASE", "RANGE", "SCHEMES"} for t in node.targets):
            keep.append(node)
        elif isinstance(node, ast.FunctionDef) and node.name == "outcome":
            keep.append(node)
    ns = {"math": math, "random": random, "dt": dt}
    exec(compile(ast.Module(body=keep, type_ignores=[]), "generate.py", "exec"), ns)
    return ns


def map_audience(values, where):
    unknown = [v for v in values if v not in AUD_MAP]
    if unknown:
        sys.exit(f"STOP: unknown audience value(s) {unknown} in {where}")
    return [AUD_MAP[v] for v in values]


# ----------------------------------------------------------------- part 1
def convert_originals(ns):
    events = {e["id"]: e for e in ns["EVENTS"]}
    rows, mismatches = [], []
    with open(PACK / "outcomes.csv", newline="", encoding="utf-8") as fh:
        for o in csv.DictReader(fh):
            pid = "P" + o["event_id"].split("-")[1]
            e = events[pid]
            f = e["f"]
            if f["event_type"] not in TYPE_MAP:
                sys.exit(f"STOP: unknown event_type {f['event_type']!r} in {pid}")
            if o["discount_scheme"] not in SCHEME_MAP:
                sys.exit(f"STOP: unknown discount_scheme {o['discount_scheme']!r} in {pid}")
            # sanity check: the pack's own logic reproduces this outcome row
            again = ns["outcome"](e, random.Random("outcome-" + e["id"]))
            if (again["codes_issued"], again["codes_used"], again["total_discount_cost"]) != (
                    int(o["codes_issued"]), int(o["codes_used"]), float(o["total_discount_cost"])):
                mismatches.append(o["event_id"])
            rows.append(dict(
                event_id=o["event_id"], event_name=f["event_name"], event_type=TYPE_MAP[f["event_type"]],
                event_date=f["date_start"], guests=f["expected_guests"],
                audience=map_audience(f["audience"], pid), booth="booth" in f["grab_gets"],
                code_type=SCHEME_MAP[o["discount_scheme"]], codes_issued=int(o["codes_issued"]),
                codes_claimed=int(o["codes_used"]), total_discount_cost=float(o["total_discount_cost"]),
                source="original"))
    return rows, mismatches


# ----------------------------------------------------------------- part 2
# gen: event types understood by generate.py's outcome(); kol / wedding are new.
# bands: relative weight of under 100 | 100-299 | 300-999 | 1000+ for this type.
# cap: smallest and largest plausible guest count for this type.
SPEC = {
    "career-fair": dict(gen=["career_fair"], bands=[1, 2, 3, 3], cap=(60, 4000),
                        aud=[["university_students"], ["university_students", "young_professionals"], ["young_professionals"]],
                        names=["Graduate Career Fair", "Tech Jobs Expo", "Internship Day", "Hospitality Careers Fair"]),
    "school": dict(gen=["campus_event"], bands=[2, 3, 3, 1], cap=(50, 2500),
                   aud=[["university_students"], ["university_students", "families"], ["families"]],
                   names=["Campus Open Day", "Faculty Sports Day", "Graduation Night", "Science Fair", "Freshers Week"]),
    "festival": dict(gen=["concert", "community_cultural"], bands=[1, 1, 2, 4], cap=(80, 25000),
                     aud=[["general_public"], ["general_public", "young_professionals"], ["families", "general_public"],
                          ["university_students", "young_professionals"]],
                     names=["Riverside Music Night", "Lantern Festival", "Street Food Festival", "Indie Concert"]),
    "corporate": dict(gen=["conference"], bands=[2, 3, 3, 1], cap=(30, 2000),
                      aud=[["business"], ["business", "young_professionals"], ["young_professionals"]],
                      names=["SME Growth Forum", "Fintech Summit", "Logistics Conference", "HR Leaders Breakfast"]),
    "kol": dict(gen=["kol"], bands=[2, 3, 2, 2], cap=(40, 6000),
                aud=[["young_professionals"], ["university_students", "young_professionals"], ["general_public"]],
                names=["Creator Fan Meetup", "Beauty KOL Workshop", "Food Vlogger Tour", "Gaming Streamer Meet & Greet"]),
    "wedding": dict(gen=["wedding"], bands=[1, 2, 4, 1], cap=(50, 1500),
                    aud=[["families"], ["families", "general_public"], ["families", "young_professionals"]],
                    names=["Wedding Reception", "Wedding Ceremony & Party", "KOL Wedding"]),
    "other": dict(gen=["sports", "competition", "other"], bands=[2, 2, 2, 2], cap=(40, 8000),
                  aud=[["young_professionals", "general_public"], ["university_students"], ["general_public"], ["families"]],
                  names=["Fun Run", "Esports Cup", "Charity Bazaar", "Coding Challenge", "Bike Ride"]),
}
# ASSUMPTION: base use rates for the two types the pack has no history for.
#   kol     0.45 - followers grab codes from a post but many never travel to the meetup.
#   wedding 0.60 - a known guest list that has to reach one venue, similar to campus events.
NEW_BASE = {"kol": 0.45, "wedding": 0.60}
CITIES = ["Phnom Penh", "Siem Reap", "Battambang", "Sihanoukville", "Kampot", "Takeo", "Kratie"]
# Unusual events: a multiplier on codes claimed, or on the average discount per code.
UNUSUAL = [("rained out", "claimed", 0.35), ("codes sent the morning of the event", "claimed", 0.50),
           ("organiser never handed most codes out", "claimed", 0.25),
           ("codes shared widely on social media", "claimed_to_max", 0.97),
           ("remote venue, long rides", "discount", 1.60)]


def ask_pattern(ns):
    """How the originals asked for codes, per generate.py event type: the share of
    proposals that named a number of codes, and the codes-asked / guests ratios
    they used. Added events copy this, so codes_issued then follows generate.py's
    own rule (60-100% of the ask, or 40% of guests / 15% for concerts if no ask)."""
    by = {}
    for e in ns["EVENTS"]:
        if e.get("q") == "junk":
            continue
        t, g, c = e["f"]["event_type"], e["f"]["expected_guests"], e["ask"].get("codes")
        d = by.setdefault(t, {"n": 0, "ratios": []})
        d["n"] += 1
        if c:
            d["ratios"].append(c / g)
    # ASSUMPTION for kol and wedding (no originals): pool all non-festival originals.
    pooled = {"n": 0, "ratios": []}
    for t, d in by.items():
        if t not in ("concert", "community_cultural"):
            pooled["n"] += d["n"]
            pooled["ratios"] += d["ratios"]
    by["kol"] = by["wedding"] = pooled
    return {t: (len(d["ratios"]) / d["n"], d["ratios"]) for t, d in by.items()}


def guests_for(rnd, spec):
    lo_cap, hi_cap = spec["cap"]
    edges = [(lo_cap, 99), (100, 299), (300, 999), (1000, hi_cap)]
    lo, hi = edges[rnd.choices(range(4), weights=spec["bands"])[0]]
    lo, hi = max(lo, lo_cap), min(hi, hi_cap)
    return int(round(math.exp(rnd.uniform(math.log(lo), math.log(hi)))))


def add_events(ns, originals):
    rnd = random.Random(SEED)
    ns["BASE"].update(NEW_BASE)
    ASK = ask_pattern(ns)
    have = Counter(r["event_type"] for r in originals)
    plan = [t for t in TYPES for _ in range(max(0, 10 - have[t]))]
    total = len(originals) + len(plan)
    need50 = round(0.7 * total) - sum(r["code_type"] == "pct50" for r in originals)
    codes = ["pct50"] * need50 + ["pct30"] * (len(plan) - need50)
    rnd.shuffle(codes)

    rows = []
    for i, (t, code) in enumerate(zip(plan, codes), 1):
        spec = SPEC[t]
        gen = rnd.choice(spec["gen"])
        g = guests_for(rnd, spec)
        aud = rnd.choice(spec["aud"])
        start = dt.date(2024, 3, 1) + dt.timedelta(days=rnd.randint(0, 820))
        end = start + dt.timedelta(days=rnd.choice([0, 0, 1] if t == "wedding" else [0, 0, 1, 2]))
        p_ask, ratios = ASK[gen]
        ask_codes = max(50, int(round(g * rnd.choice(ratios) / 50) * 50)) if rnd.random() < p_ask else None
        e = dict(id=f"A{i:03d}",
                 f=dict(event_type=gen, expected_guests=g, audience=aud,
                        date_start=start.isoformat(), date_end=end.isoformat()),
                 ask=dict(codes=ask_codes, scheme=CODE_TO_SCHEME[code], per_user=rnd.choice([1, 1, 1, 2, 2, 3])))
        o = ns["outcome"](e, random.Random(f"{SEED}-outcome-{i}"))
        rows.append(dict(
            event_id=f"ADD-{i:03d}", event_name=f"{rnd.choice(spec['names'])} ({rnd.choice(CITIES)})",
            event_type=t, event_date=start.isoformat(), guests=g, audience=map_audience(aud, e["id"]),
            booth=rnd.random() < 0.6, code_type=code, codes_issued=o["codes_issued"],
            codes_claimed=o["codes_used"], total_discount_cost=o["total_discount_cost"], source="added"))

    # booth: make sure every type has both true and false
    for t in TYPES:
        mine = [r for r in originals + rows if r["event_type"] == t]
        if len({r["booth"] for r in mine}) == 1:
            flip = next(r for r in rows if r["event_type"] == t)
            flip["booth"] = not flip["booth"]

    # unusual events: 5 different types, picked by the seeded generator
    picks, seen = [], set()
    for r in rnd.sample(rows, len(rows)):
        if r["event_type"] not in seen:
            picks.append(r); seen.add(r["event_type"])
        if len(picks) == len(UNUSUAL):
            break
    for r, (why, what, k) in zip(picks, UNUSUAL):
        avg = r["total_discount_cost"] / r["codes_claimed"]
        if what == "claimed":
            r["codes_claimed"] = max(1, int(round(r["codes_claimed"] * k)))
        elif what == "claimed_to_max":
            r["codes_claimed"] = max(r["codes_claimed"], int(round(r["codes_issued"] * k)))
        else:
            avg *= k
        r["total_discount_cost"] = round(r["codes_claimed"] * avg, 2)
        r["event_name"] += f" [unusual: {why}]"
    return rows, picks


def issued_per_guest_table(rows):
    """codes_issued / guests per event type, originals vs added (median and mean)."""
    import statistics as st
    print("\ncodes_issued / guests per event type")
    print(f"  {'type':<12}{'orig n':>7}{'orig median':>12}{'orig mean':>10}{'added n':>9}{'added median':>13}{'added mean':>11}")
    for t in TYPES:
        o = [r["codes_issued"] / r["guests"] for r in rows if r["event_type"] == t and r["source"] == "original"]
        a = [r["codes_issued"] / r["guests"] for r in rows if r["event_type"] == t and r["source"] == "added"]
        f = lambda v, fn: f"{fn(v):.2f}" if v else "-"
        print(f"  {t:<12}{len(o):>7}{f(o, st.median):>12}{f(o, st.mean):>10}{len(a):>9}{f(a, st.median):>13}{f(a, st.mean):>11}")


# ----------------------------------------------------------------- checks
def run_checks(rows, mismatches):
    by_type = Counter(r["event_type"] for r in rows)
    checks = [
        ("22 original rows kept", sum(r["source"] == "original" for r in rows) == 22),
        ("pack logic reproduces outcomes.csv", not mismatches),
        ("every type has at least 10 rows", all(by_type[t] >= 10 for t in TYPES)),
        ("about 70 rows in total", 65 <= len(rows) <= 75),
        ("only known event types", set(by_type) <= set(TYPES)),
        ("only known audiences", all(set(r["audience"]) <= set(AUD_MAP.values()) for r in rows)),
        ("all 4 guest bands used", {band(r["guests"]) for r in rows} == set(BANDS)),
        ("pct50 share between 65% and 75%", 0.65 <= sum(r["code_type"] == "pct50" for r in rows) / len(rows) <= 0.75),
        ("booth true and false in every type", all(len({r["booth"] for r in rows if r["event_type"] == t}) == 2 for t in TYPES)),
        ("codes_claimed <= codes_issued", all(r["codes_claimed"] <= r["codes_issued"] for r in rows)),
        ("codes_claimed >= 1 and guests >= 1", all(r["codes_claimed"] >= 1 and r["guests"] >= 1 for r in rows)),
        ("event_ids unique", len({r["event_id"] for r in rows}) == len(rows)),
    ]
    return checks


def main():
    ns = load_pack_logic()
    originals, mismatches = convert_originals(ns)
    added, unusual = add_events(ns, originals)
    rows = originals + added

    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow({**r, "audience": ";".join(r["audience"]), "booth": str(r["booth"]).lower()})

    print(f"SYNTHETIC DATA. Wrote {len(rows)} rows to {OUT.name} ({len(originals)} original, {len(added)} added)\n")
    print(f"{'type':<12}{'rows':>5}{'orig':>6}{'added':>6}  " + "  ".join(f"{b:>9}" for b in BANDS) + "  pct50 pct30  booth T/F")
    for t in TYPES:
        mine = [r for r in rows if r["event_type"] == t]
        bc = Counter(band(r["guests"]) for r in mine)
        print(f"{t:<12}{len(mine):>5}{sum(r['source'] == 'original' for r in mine):>6}{sum(r['source'] == 'added' for r in mine):>6}  "
              + "  ".join(f"{bc[b]:>9}" for b in BANDS)
              + f"  {sum(r['code_type'] == 'pct50' for r in mine):>5} {sum(r['code_type'] == 'pct30' for r in mine):>5}"
              + f"  {sum(r['booth'] for r in mine):>5}/{sum(not r['booth'] for r in mine)}")
    bc = Counter(band(r["guests"]) for r in rows)
    cc = Counter(r["code_type"] for r in rows)
    print(f"{'TOTAL':<12}{len(rows):>5}{len(originals):>6}{len(added):>6}  " + "  ".join(f"{bc[b]:>9}" for b in BANDS)
          + f"  {cc['pct50']:>5} {cc['pct30']:>5}   ({cc['pct50'] / len(rows):.0%} pct50)")

    print("\nUnusual events:")
    for r in unusual:
        print(f"  {r['event_id']}  {r['event_type']:<12} {r['event_name']}  "
              f"claimed {r['codes_claimed']}/{r['codes_issued']}  ${r['total_discount_cost']:.2f}")
    print(f"\nAssumed base use rates (no history in the pack): {NEW_BASE}")
    issued_per_guest_table(rows)

    print("\nChecks:")
    checks = run_checks(rows, mismatches)
    for name, ok in checks:
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}")
    if mismatches:
        print(f"  outcome mismatches: {mismatches}")
    if not all(ok for _, ok in checks):
        sys.exit(1)


if __name__ == "__main__":
    main()
