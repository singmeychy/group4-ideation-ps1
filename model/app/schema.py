"""Input schema and validation for proposals and for the history file."""
import csv
import re
from datetime import date
from pathlib import Path
from typing import Literal, Optional, Union

from pydantic import BaseModel, Field, StrictBool, StrictInt, ValidationError, field_validator

EVENT_TYPES = ("career-fair", "school", "festival", "corporate", "kol", "wedding", "other")
AUDIENCES = ("students", "young-pro", "business", "families", "mixed")
CODE_TYPES = ("pct50", "pct30")
DEFAULT_CODE_TYPE = "pct50"

EventType = Literal["career-fair", "school", "festival", "corporate", "kol", "wedding", "other"]
Audience = Literal["students", "young-pro", "business", "families", "mixed"]
CodeType = Literal["pct50", "pct30"]
Text = Union[str, list[str]]

FORECAST_FIELDS = ("event_type", "expected_guests", "audience", "booth", "code_type")
FORM_FIELDS = ("event_name", "contact_email", "start_date", "location", "key_ask", "in_return", "visibility")

# History files may use the data pack's audience names.
HISTORY_AUDIENCE_MAP = {"university_students": "students", "young_professionals": "young-pro", "general_public": "mixed"}

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ForecastInput(BaseModel):
    """The fields the maths uses."""
    event_type: EventType
    expected_guests: StrictInt = Field(ge=1)
    audience: list[Audience] = Field(min_length=1)
    booth: StrictBool
    code_type: CodeType = DEFAULT_CODE_TYPE


class FormFields(BaseModel):
    """Required on the form, not used in the maths."""
    event_name: str = Field(min_length=1)
    contact_email: str
    start_date: date
    location: str = Field(min_length=1)
    key_ask: Text
    in_return: Text
    visibility: Text
    end_date: Optional[date] = None
    booth_spot: Optional[str] = None
    codes_requested: Optional[StrictInt] = Field(default=None, ge=1)
    summary: Optional[str] = None

    @field_validator("contact_email")
    @classmethod
    def _email(cls, v):
        if not EMAIL_RE.match(v):
            raise ValueError("not a valid email address")
        return v


def _is_missing(data, name):
    v = data.get(name)
    return v is None or v == "" or v == []


def check_proposal(data):
    """Returns a dict:
      forecast_input  ForecastInput dict, or None if anything forecast-related is missing/invalid
      missing         forecast fields that are missing (never guessed)
      missing_form    form fields that are missing (do not block the forecast)
      errors          invalid values, as "field: message"
      notes           e.g. code_type defaulted
    """
    missing = [f for f in FORECAST_FIELDS if f != "code_type" and _is_missing(data, f)]
    missing_form = [f for f in FORM_FIELDS if _is_missing(data, f)]
    notes, errors = [], []
    if _is_missing(data, "code_type"):
        notes.append(f"code_type not set by staff, using default {DEFAULT_CODE_TYPE}")

    fi = None
    if not missing:
        try:
            fi = ForecastInput(**{f: data[f] for f in FORECAST_FIELDS if not _is_missing(data, f)}).model_dump()
        except ValidationError as ex:
            errors += [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in ex.errors()]
    present_form = {k: v for k, v in data.items() if k not in FORECAST_FIELDS and not _is_missing(data, k)}
    try:
        _validate_form_partial(present_form)
    except ValidationError as ex:
        errors += [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in ex.errors() if e["type"] != "missing"]
    return {"forecast_input": fi if not errors else None, "missing": missing,
            "missing_form": missing_form, "errors": errors, "notes": notes}


def _validate_form_partial(present):
    """Validate the form fields that are present; missing ones are reported separately."""
    FormFields(**present)


# ------------------------------------------------------------------ history
HISTORY_COLUMNS = ("event_id", "event_type", "guests", "audience", "booth", "code_type",
                   "codes_issued", "codes_claimed", "total_discount_cost")


class HistoryError(ValueError):
    pass


def normalize_audience(values):
    """Map history audience names; raise on anything that doesn't fit the list."""
    out, unknown = [], []
    for v in values:
        v = HISTORY_AUDIENCE_MAP.get(v, v)
        (out if v in AUDIENCES else unknown).append(v)
    if unknown:
        raise HistoryError(f"unknown audience value(s): {unknown}")
    return out


def load_history(path):
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"{path} not found. Build it with: python -m tools.generate_history (from model/)")
    events, problems = [], []
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        lacking = [c for c in HISTORY_COLUMNS if c not in (reader.fieldnames or [])]
        if lacking:
            raise HistoryError(f"{path.name} is missing column(s): {lacking}")
        for row in reader:
            rid = row["event_id"]
            try:
                aud = normalize_audience([a.strip() for a in row["audience"].split(";") if a.strip()])
            except HistoryError as ex:
                problems.append(f"{rid}: {ex}")
                continue
            if row["event_type"] not in EVENT_TYPES:
                problems.append(f"{rid}: unknown event_type {row['event_type']!r}")
            if row["code_type"] not in CODE_TYPES:
                problems.append(f"{rid}: unknown code_type {row['code_type']!r}")
            if row["booth"].lower() not in ("true", "false"):
                problems.append(f"{rid}: booth must be true/false, got {row['booth']!r}")
            e = dict(row, audience=aud, booth=row["booth"].lower() == "true", guests=int(row["guests"]),
                     codes_issued=int(row["codes_issued"]), codes_claimed=int(row["codes_claimed"]),
                     total_discount_cost=float(row["total_discount_cost"]))
            if e["guests"] < 1 or e["codes_claimed"] < 1 or e["codes_claimed"] > e["codes_issued"]:
                problems.append(f"{rid}: need guests >= 1 and 1 <= codes_claimed <= codes_issued")
            events.append(e)
    if problems:
        raise HistoryError("history has values that do not fit:\n  " + "\n  ".join(problems))
    return events
