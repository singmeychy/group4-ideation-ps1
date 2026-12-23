"""HTTP wrapper around app.model. Stateless: no database, no keys, no AI calls.

GET  /health
POST /forecast  {proposal, past_events, codes?}

Missing forecast fields and "not enough data" are normal answers (200) with a
status. Invalid values are 422. The maths lives in app.model and is unchanged.
"""
from typing import Annotated, Literal, Optional

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator, model_validator

from app import model, schema

VERSION = "1.0.0"
MAX_PAST_EVENTS = 10_000

app = FastAPI(title="EventDesk forecast model", version=VERSION,
              description="KNN (K = 3, Hamming distance) promo-code cost forecast. Synthetic data only so far.")


class ProposalIn(BaseModel):
    """Forecast fields. Each may be absent (-> status missing_fields); a value
    that is present but invalid is a 422. Other proposal fields are ignored."""
    model_config = ConfigDict(extra="ignore")

    event_type: Optional[schema.EventType] = None
    expected_guests: Optional[StrictInt] = Field(default=None, ge=1)
    audience: Optional[list[schema.Audience]] = None
    booth: Optional[StrictBool] = None
    code_type: Optional[schema.CodeType] = None


class PastEventIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    event_id: str = Field(min_length=1)
    event_name: str = ""
    event_type: schema.EventType
    guests: StrictInt = Field(ge=1)
    audience: list[str] = Field(min_length=1)
    booth: StrictBool
    code_type: schema.CodeType
    codes_issued: StrictInt = Field(ge=1)
    codes_claimed: StrictInt = Field(ge=1)
    total_discount_cost: float = Field(ge=0)

    @field_validator("audience")
    @classmethod
    def _audience(cls, v):
        try:
            return schema.normalize_audience(v)  # maps university_students etc.; raises on anything else
        except schema.HistoryError as ex:
            raise ValueError(str(ex))

    @model_validator(mode="after")
    def _claimed_le_issued(self):
        if self.codes_claimed > self.codes_issued:
            raise ValueError("codes_claimed must not be more than codes_issued")
        return self


class ForecastRequest(BaseModel):
    proposal: ProposalIn
    past_events: Annotated[list[PastEventIn], Field(max_length=MAX_PAST_EVENTS)]
    codes: Optional[StrictInt] = Field(default=None, ge=1, description="Staff's own number of codes")


@app.get("/health")
def health():
    return {"status": "ok", "version": VERSION}


def _missing(p: ProposalIn) -> list[str]:
    out = []
    for f in ("event_type", "expected_guests", "audience", "booth"):
        v = getattr(p, f)
        if v is None or v == []:
            out.append(f)
    return out


@app.post("/forecast")
def post_forecast(req: ForecastRequest):
    p = req.proposal
    notes = []
    missing = _missing(p)
    if missing:
        return {"status": "missing_fields", "missing": missing,
                "message": f"Cannot forecast. Missing forecast field(s): {', '.join(missing)}. Nothing is guessed."}

    code_type = p.code_type
    if code_type is None:
        code_type = schema.DEFAULT_CODE_TYPE
        notes.append(f"code_type not set by staff, using default {schema.DEFAULT_CODE_TYPE}")

    proposal = {"event_type": p.event_type, "expected_guests": p.expected_guests,
                "audience": list(p.audience), "booth": p.booth, "code_type": code_type}
    history = [e.model_dump() for e in req.past_events]
    r = model.forecast(proposal, history)
    if r["status"] != "ok":
        return {**r, "notes": notes, "message": model.explain(r)}

    codes = req.codes if req.codes is not None else r["suggested_codes"]
    main = model.cost_forecast(codes, r["use_rate"], r["avg_discount"], r["close_count"])
    neighbours = r.pop("neighbours")
    return {
        **r,
        "notes": notes,
        # main forecast, for the staff number of codes if given, else the suggested number
        "codes": codes,
        "codes_source": "staff" if req.codes is not None else "suggested",
        "expected_cost": main["expected_cost"],
        "expected_cost_low": main["low"],
        "expected_cost_high": main["high"],
        "expected_cost_range_pct": main["range_pct"],
        "closest_events": neighbours,
        "explanation": model.explain(r | {"neighbours": neighbours}, req.codes),
    }
