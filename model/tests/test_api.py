import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

PROPOSAL = {"event_type": "career-fair", "expected_guests": 1200, "audience": ["students"], "booth": True, "code_type": "pct50"}


def ev(eid, guests, issued, claimed, cost, **kw):
    e = {"event_id": eid, "event_name": eid, "event_type": "career-fair", "guests": guests, "audience": ["students"],
         "booth": True, "code_type": "pct50", "codes_issued": issued, "codes_claimed": claimed, "total_discount_cost": cost}
    return e | kw


HISTORY = [ev("A", 1500, 337, 226, 350), ev("B", 1000, 266, 165, 280), ev("C", 800, 286, 200, 300)]


def post(proposal=PROPOSAL, past=HISTORY, **extra):
    return client.post("/forecast", json={"proposal": proposal, "past_events": past, **extra})


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_355_example():
    r = post()
    assert r.status_code == 200
    b = r.json()
    assert b["status"] == "ok"
    assert round(b["budget"]) == 355 and (b["range_low"], b["range_high"]) == (280, 430)
    assert round(b["use_rate"] * 100) == 66 and round(b["avg_discount"], 2) == 1.58
    assert b["suggested_codes"] == 338 and b["codes"] == 338 and b["codes_source"] == "suggested"
    assert round(b["expected_cost"]) == 355 and (b["expected_cost_low"], b["expected_cost_high"]) == (280, 430)
    assert [e["event_id"] for e in b["closest_events"]] == ["B", "A", "C"]  # A and B both 4/4: B is 200 guests away, A 300
    c = next(e for e in b["closest_events"] if e["event_id"] == "C")
    assert c["matches"] == {"event_type": True, "guest_band": False, "audience": True, "booth": True}
    assert c["match_count"] == 3 and c["close"] is True
    assert "$355" in b["explanation"]


def test_staff_codes():
    b = post(codes=400).json()
    assert b["codes"] == 400 and b["codes_source"] == "staff"
    assert b["expected_cost"] == pytest.approx(419.77, abs=0.01) and (b["expected_cost_low"], b["expected_cost_high"]) == (340, 500)
    assert round(b["budget"]) == 355  # starting point unchanged


def test_missing_fields_is_a_normal_answer():
    p = {k: v for k, v in PROPOSAL.items() if k not in ("audience", "booth")}
    r = post(proposal=p)
    assert r.status_code == 200 and r.json() == r.json() | {"status": "missing_fields", "missing": ["audience", "booth"]}


def test_empty_audience_counts_as_missing_not_guessed():
    b = post(proposal=PROPOSAL | {"audience": []}).json()
    assert b["status"] == "missing_fields" and b["missing"] == ["audience"]


def test_not_enough_data_is_a_normal_answer():
    r = post(past=HISTORY[:2] + [HISTORY[2] | {"code_type": "pct30"}])
    assert r.status_code == 200
    b = r.json()
    assert b["status"] == "not_enough_data" and b["events_available"] == 2 and "budget" not in b


def test_code_type_defaults_with_note():
    p = {k: v for k, v in PROPOSAL.items() if k != "code_type"}
    b = post(proposal=p).json()
    assert b["status"] == "ok" and b["code_type"] == "pct50" and b["notes"]


def test_history_audience_names_are_mapped():
    past = [e | {"audience": ["university_students"]} for e in HISTORY]
    b = post(past=past).json()
    assert b["status"] == "ok" and b["closest_events"][0]["audience"] == ["students"]


def test_extra_proposal_fields_are_ignored():
    assert post(proposal=PROPOSAL | {"event_name": "X", "key_ask": "codes"}).json()["status"] == "ok"


@pytest.mark.parametrize("proposal", [
    PROPOSAL | {"event_type": "concert"},
    PROPOSAL | {"expected_guests": 0},
    PROPOSAL | {"expected_guests": 12.5},
    PROPOSAL | {"expected_guests": "1200"},
    PROPOSAL | {"audience": ["kids"]},
    PROPOSAL | {"booth": "yes"},
    PROPOSAL | {"code_type": "pct40"},
])
def test_invalid_proposal_values_are_422(proposal):
    assert post(proposal=proposal).status_code == 422


@pytest.mark.parametrize("bad", [
    {"audience": ["retirees"]},
    {"audience": []},
    {"codes_claimed": 400},  # more than issued
    {"codes_issued": 0},
    {"guests": 0},
    {"event_type": "concert"},
    {"total_discount_cost": -1},
])
def test_invalid_past_events_are_422(bad):
    assert post(past=[HISTORY[0] | bad] + HISTORY[1:]).status_code == 422


def test_invalid_codes_is_422():
    assert post(codes=0).status_code == 422


def test_body_missing_past_events_is_422():
    assert client.post("/forecast", json={"proposal": PROPOSAL}).status_code == 422
