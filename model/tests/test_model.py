import math

import pytest

from app import model, schema


def ev(eid, guests, issued, claimed, cost, event_type="career-fair", audience=("students",), booth=True, code_type="pct50"):
    return {"event_id": eid, "event_type": event_type, "guests": guests, "audience": list(audience), "booth": booth,
            "code_type": code_type, "codes_issued": issued, "codes_claimed": claimed, "total_discount_cost": cost}


PROPOSAL = {"event_type": "career-fair", "expected_guests": 1200, "audience": ["students"], "booth": True, "code_type": "pct50"}
A = ev("A", 1500, 337, 226, 350)
B = ev("B", 1000, 266, 165, 280)
C = ev("C", 800, 286, 200, 300)
BUDGET = (350 / 1500 + 280 / 1000 + 300 / 800) / 3 * 1200  # 355.33


# --------------------------------------------------------------- worked example
def test_exact_example():
    r = model.forecast(PROPOSAL, [A, B, C])
    assert r["status"] == "ok"
    assert round(r["budget"]) == 355
    assert (r["range_low"], r["range_high"]) == (280, 430)
    assert r["close_count"] == 3 and r["low_confidence"] is False
    assert round(r["use_rate"] * 100) == 66
    assert round(r["avg_discount"], 2) == 1.58
    assert r["suggested_codes"] == 338
    assert round(r["expected_cost"]) == 355
    by_id = {n["event_id"]: n for n in r["neighbours"]}
    assert by_id["C"]["matches"] == {"event_type": True, "guest_band": False, "audience": True, "booth": True}
    assert by_id["A"]["match_count"] == 4 and by_id["C"]["match_count"] == 3
    assert by_id["B"]["cost_per_guest"] == pytest.approx(0.28)


def test_staff_codes_recalculate_expected_cost():
    r = model.forecast(PROPOSAL, [A, B, C])
    assert model.expected_cost(400, r["use_rate"], r["avg_discount"]) == pytest.approx(400 * r["use_rate"] * r["avg_discount"])
    assert model.expected_cost(400, r["use_rate"], r["avg_discount"]) > r["expected_cost"]


def test_explanation_is_one_line():
    line = model.explain(model.forecast(PROPOSAL, [A, B, C]))
    assert "\n" not in line and "$355" in line and "338 suggested codes" in line and "$280-$430" in line


def test_expected_cost_is_main_forecast_with_range():
    r = model.forecast(PROPOSAL, [A, B, C])
    assert round(r["expected_cost"]) == 355  # 338 x 66.3% x $1.58 = 354.72
    assert (r["expected_cost_low"], r["expected_cost_high"]) == (280, 430)  # same +/-20% rule


def test_staff_codes_get_same_range_rule():
    r = model.forecast(PROPOSAL, [A, B, C])
    c = model.cost_forecast(400, r["use_rate"], r["avg_discount"], r["close_count"])
    assert c["expected_cost"] == pytest.approx(400 * r["use_rate"] * r["avg_discount"])  # 419.78
    assert (c["low"], c["high"], c["range_pct"]) == (340, 500, 0.20)
    c0 = model.cost_forecast(400, r["use_rate"], r["avg_discount"], 0)
    assert (c0["low"], c0["high"], c0["low_confidence"]) == (250, 590, True)
    assert "400 entered codes" in model.explain(r, 400)


def test_starting_point_budget_formula_unchanged():
    r = model.forecast(PROPOSAL, [A, B, C])
    assert r["budget"] == pytest.approx(BUDGET) and (r["range_low"], r["range_high"]) == (280, 430)


# --------------------------------------------------------------- range rules
def test_range_one_or_two_close():
    assert model.budget_range(BUDGET, 1)[:2] == (250, 460)
    assert model.budget_range(BUDGET, 2)[:2] == (250, 460)


def test_range_zero_close():
    assert model.budget_range(BUDGET, 0)[:2] == (210, 500)


def test_range_end_to_end_two_close():
    c2 = dict(C, booth=False)  # C drops to 2 matches -> not close
    r = model.forecast(PROPOSAL, [A, B, c2])
    assert r["close_count"] == 2 and (r["range_low"], r["range_high"]) == (250, 460) and not r["low_confidence"]


def test_range_end_to_end_zero_close():
    hist = [dict(e, event_type="festival", booth=False) for e in (A, B, C)]
    r = model.forecast(PROPOSAL, hist)
    assert round(r["budget"]) == 355
    assert r["close_count"] == 0 and (r["range_low"], r["range_high"]) == (210, 500) and r["low_confidence"] is True


def test_range_uses_unrounded_budget():
    # 106.25 * 0.8 = 85.0 -> 90; rounding the budget first would give 106 * 0.8 = 84.8 -> 80
    low, high, _ = model.budget_range(106.25, 3)
    assert (low, high) == (90, 130)


# --------------------------------------------------------------- neighbours
def test_tie_break_by_guest_gap_then_event_id():
    p = dict(PROPOSAL, expected_guests=1200)
    hist = [ev("Z", 1300, 100, 50, 100), ev("Y", 1100, 100, 50, 100),  # both gap 100
            ev("X", 2000, 100, 50, 100), ev("W", 1250, 100, 50, 100)]  # gap 800, gap 50
    near = model.nearest_events(p, hist)
    assert [n["event"]["event_id"] for n in near] == ["W", "Y", "Z"]  # W (50), then Y before Z by id


def test_distance_beats_guest_gap():
    hist = [ev("near-but-different", 1200, 100, 50, 100, event_type="wedding", booth=False),
            ev("A", 5000, 100, 50, 100), ev("B", 6000, 100, 50, 100), ev("C", 7000, 100, 50, 100)]
    assert "near-but-different" not in [n["event"]["event_id"] for n in model.nearest_events(PROPOSAL, hist)]


def test_only_same_code_type_and_fewer_than_3():
    hist = [A, B, dict(C, code_type="pct30"), ev("D", 900, 100, 50, 100, code_type="pct30")]
    r = model.forecast(PROPOSAL, hist)
    assert r["status"] == "not_enough_data" and r["events_available"] == 2
    assert "budget" not in r
    assert "Not enough data" in model.explain(r)


def test_audience_overlap():
    p = dict(PROPOSAL, audience=["students", "mixed"])
    assert model.match_details(p, ev("x", 1200, 1, 1, 1, audience=["mixed"]))["audience"] is True
    assert model.match_details(p, ev("x", 1200, 1, 1, 1, audience=["business", "students"]))["audience"] is True
    assert model.match_details(p, ev("x", 1200, 1, 1, 1, audience=["business"]))["audience"] is False


@pytest.mark.parametrize("a,b", [(99, 100), (299, 300), (999, 1000)])
def test_guest_band_edges(a, b):
    assert model.guest_band(a) != model.guest_band(b)
    assert model.match_details(dict(PROPOSAL, expected_guests=a), ev("x", b, 1, 1, 1))["guest_band"] is False


def test_guest_band_values():
    assert [model.guest_band(g) for g in (1, 99, 100, 299, 300, 999, 1000, 50000)] == \
        ["under 100", "under 100", "100-299", "100-299", "300-999", "300-999", "1000+", "1000+"]


def test_round_to_10_half_up():
    assert model.round_to_10(285) == 290 and model.round_to_10(284.9) == 280 and model.round_to_10(425) == 430


# --------------------------------------------------------------- schema
FULL = {"event_name": "X", "contact_email": "a@example.com", "start_date": "2026-03-20", "location": "PP",
        "key_ask": "codes", "in_return": "booth", "visibility": "logo", **PROPOSAL}


def test_valid_proposal():
    c = schema.check_proposal(FULL)
    assert c["missing"] == [] and c["errors"] == [] and c["forecast_input"]["expected_guests"] == 1200


def test_missing_forecast_field_lists_it_and_does_not_guess():
    data = {k: v for k, v in FULL.items() if k not in ("audience", "booth")}
    c = schema.check_proposal(data)
    assert c["missing"] == ["audience", "booth"] and c["forecast_input"] is None


def test_empty_audience_counts_as_missing():
    c = schema.check_proposal(dict(FULL, audience=[]))
    assert c["missing"] == ["audience"] and c["forecast_input"] is None


def test_code_type_defaults_to_pct50_with_note():
    data = {k: v for k, v in FULL.items() if k != "code_type"}
    c = schema.check_proposal(data)
    assert c["forecast_input"]["code_type"] == "pct50" and c["notes"]


def test_missing_form_field_reported_but_does_not_block():
    data = {k: v for k, v in FULL.items() if k != "contact_email"}
    c = schema.check_proposal(data)
    assert c["missing_form"] == ["contact_email"] and c["forecast_input"] is not None


@pytest.mark.parametrize("field,value", [("event_type", "concert"), ("expected_guests", 0), ("expected_guests", 12.5),
                                         ("audience", ["students", "kids"]), ("booth", "yes"), ("code_type", "pct40"),
                                         ("contact_email", "not-an-email")])
def test_invalid_values(field, value):
    c = schema.check_proposal(dict(FULL, **{field: value}))
    assert c["errors"] and c["forecast_input"] is None


def test_history_audience_mapping():
    assert schema.normalize_audience(["university_students", "young_professionals", "general_public", "families"]) == \
        ["students", "young-pro", "mixed", "families"]
    with pytest.raises(schema.HistoryError):
        schema.normalize_audience(["retirees"])


def test_load_history_missing_file(tmp_path):
    with pytest.raises(FileNotFoundError):
        schema.load_history(tmp_path / "past_events.csv")


def test_load_history_rejects_unknown_values(tmp_path):
    p = tmp_path / "h.csv"
    p.write_text("event_id,event_type,guests,audience,booth,code_type,codes_issued,codes_claimed,total_discount_cost\n"
                 "E1,concert,100,students,true,pct50,100,50,80\n", encoding="utf-8")
    with pytest.raises(schema.HistoryError, match="concert"):
        schema.load_history(p)
