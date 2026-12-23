# EventDesk forecast model

A small, explainable promo-code cost forecast. **KNN with K = 3 and Hamming distance on 4 attributes. No weights, no scores, no ML training, no AI calls.** It's a stateless HTTP service: no database and no keys. The data so far is **synthetic**, so results are not real accuracy.

## How it works

1. **Pick the 3 closest past events**, using only events with the same `code_type`. There are 4 matches: same event type, same guest band (under 100 / 100-299 / 300-999 / 1000+), at least one audience in common, same booth. `distance = 4 - matches`. Ties go to the closest guest count, then `event_id`. With fewer than 3 events the answer is `not_enough_data`.
2. **Expected cost (the main forecast)** = codes × use rate × average discount. The use rate (claimed / issued) and the average discount (cost / claimed) are simple averages over the 3 events.
3. **Range**: an event is "close" if 3 or 4 of the 4 match. 3 close → ±20%; 1–2 → ±30%; 0 → ±40% and `low_confidence`. The range is computed on the unrounded value and rounded to the nearest $10.
4. **Starting point**: average (cost / guests) of the 3 × expected guests. `suggested_codes = floor(budget / (use_rate × avg_discount))`.

## API

`GET /health` → `{"status": "ok", "version": "1.0.0"}`

`POST /forecast`
```json
{
  "proposal": {"event_type": "career-fair", "expected_guests": 1200, "audience": ["students"], "booth": true, "code_type": "pct50"},
  "past_events": [{"event_id": "A", "event_name": "...", "event_type": "career-fair", "guests": 1500, "audience": ["students"],
                   "booth": true, "code_type": "pct50", "codes_issued": 337, "codes_claimed": 226, "total_discount_cost": 350}],
  "codes": 400
}
```
- `event_type`: career-fair, school, festival, corporate, kol, wedding or other. `audience`: students, young-pro, business, families or mixed. Past events may also use university_students, young_professionals or general_public; anything else is a 422. `code_type`: pct50 or pct30, defaulting to pct50 with a note. `codes` is optional and is the staff's own number of codes.
- **200, `status: ok`**: `expected_cost`, `expected_cost_low` / `_high`, `codes` with `codes_source` (suggested or staff), `use_rate`, `avg_discount`, `close_count`, `low_confidence`, starting point (`budget`, `range_low` / `_high`, `suggested_codes`), `closest_events` (each with its `matches`, `match_count`, `distance`, `close`, `cost_per_guest`, `use_rate` and `avg_discount`), and an `explanation` line.
- **200, `status: missing_fields`**: `missing` lists the absent forecast fields. An empty audience counts as missing. Nothing is guessed.
- **200, `status: not_enough_data`**: fewer than 3 past events with this code type.
- **422**: a value that is present but invalid (unknown type or audience, guests < 1, non-integer, claimed > issued, and so on).

## Run

```
docker compose up -d --build        # http://127.0.0.1:8000 (bound to this machine only)
```
The image is `python:3.13.12-slim` with pinned packages, runs as non-root uid 10001 with a read-only filesystem, and has a health check. It contains only `app/` and `requirements.txt`; data, tools and tests stay out.

Local, without Docker (from `model/`):
```
pip install -r requirements-dev.txt
python -m pytest                    # model + API tests
uvicorn app.main:app --port 8000
```

## Layout

| Path | In image | What |
|---|---|---|
| `app/model.py` | yes | The maths: pure functions, ported 1:1 to `src/forecast/model.ts` for the web page |
| `app/schema.py` | yes | Input validation, history loading, audience name mapping |
| `app/main.py` | yes | FastAPI routes |
| `tests/` | no | `test_model.py` (rules, the $355 example, edges) and `test_api.py` (routes, statuses, 422s) |
| `tools/run.py` | no | `python -m tools.run examples/campus_career_fair.json [--codes N]` |
| `tools/evaluate.py` | no | Leave-one-out evaluation → `data/evaluation.csv` |
| `tools/generate_history.py` | no | Builds `data/past_events.csv` (synthetic) from `../eventdesk-synthetic-data/` |
| `data/` | no | `past_events.csv` (70 synthetic events), `evaluation.csv` |

## Rules for changes

Don't change the matching rules or the ±20/30/40% to improve a score. Report real results. Label anything from `data/` "synthetic data, not real accuracy".
