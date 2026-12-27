import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/shared/ui/cn";
import {
  AUDIENCES,
  EVENT_TYPES,
  costForecast,
  forecast,
  guestBand,
  rangePct,
  roundTo10,
  type Audience,
  type ForecastInput,
  type ForecastResult,
  type Matches,
  type PastEvent,
} from "./model";
import { DIAGRAM_FORM, DIAGRAM_HISTORY, EMPTY_FORM, SYNTHETIC_HISTORY, type FormState } from "./data";

/* ------------------------------------------------------------------ labels */
const TYPE_LABEL: Record<string, string> = {
  "career-fair": "Career fair", school: "School", festival: "Festival", corporate: "Corporate",
  kol: "KOL", wedding: "Wedding", other: "Other",
};
const AUD_LABEL: Record<string, string> = {
  students: "Students", "young-pro": "Young pros", business: "Business", families: "Families", mixed: "Mixed",
};
const BAND_LABEL: Record<string, string> = { "under 100": "Under 100", "100-299": "100–300", "300-999": "300–1,000", "1000+": "1,000+" };
const FIELD_LABEL: Record<string, string> = {
  event_type: "Event type", expected_guests: "Expected guests", audience: "Audience", booth: "Booth",
  event_name: "Event name", contact_email: "Contact email", start_date: "Start date", location: "Location",
  key_ask: "What you ask from Grab", in_return: "What Grab gets in return", visibility: "Grab visibility",
};
const FORECAST_FIELDS = ["event_type", "expected_guests", "audience", "booth"] as const;
const FORM_FIELDS = ["event_name", "contact_email", "start_date", "location", "key_ask", "in_return", "visibility"] as const;

const usd = (n: number, d = 0) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n: number, d = 0) => (n * 100).toFixed(d) + "%";

/* -------------------------------------------------------------- validation */
interface Check {
  input: ForecastInput | null;
  missing: string[];
  missingForm: string[];
  errors: Record<string, string>;
}

function checkForm(f: FormState): Check {
  const errors: Record<string, string> = {};
  const missing = FORECAST_FIELDS.filter((k) =>
    k === "audience" ? f.audience.length === 0 : f[k] === "",
  ) as string[];
  const missingForm = FORM_FIELDS.filter((k) => f[k].trim() === "") as string[];
  const guests = Number(f.expected_guests);
  if (f.expected_guests !== "" && (!Number.isInteger(guests) || guests < 1)) errors.expected_guests = "A whole number, 1 or more";
  if (f.contact_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contact_email)) errors.contact_email = "Not a valid email";
  if (f.end_date && f.start_date && f.end_date < f.start_date) errors.end_date = "Ends before it starts";
  if (f.codes_requested && !(Number.isInteger(Number(f.codes_requested)) && Number(f.codes_requested) >= 1))
    errors.codes_requested = "A whole number, 1 or more";
  const input =
    missing.length === 0 && !errors.expected_guests
      ? { event_type: f.event_type as ForecastInput["event_type"], expected_guests: guests, audience: f.audience, booth: f.booth === "yes", code_type: f.code_type }
      : null;
  return { input, missing, missingForm, errors };
}

/* --------------------------------------------------------------- small UI */
function Field({ label, hint, error, required, children }: { label: string; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline gap-1 text-sm font-medium text-ink">
        {label}
        {required && <span className="text-brand-dark">*</span>}
        {hint && <span className="ml-auto text-xs font-normal text-ink-3">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

const inputCls = (bad?: boolean) =>
  cn(
    "w-full rounded-lg border bg-surface px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-soft",
    bad ? "border-danger-line bg-danger-soft/40" : "border-line",
  );

function Seg<T extends string>({ value, options, onChange, bad }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; bad?: boolean }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5 rounded-lg", bad && "ring-2 ring-danger-line ring-offset-2")}>
      {options.map((o) => (
        <button
          type="button"
          key={o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            "rounded-full border px-3 py-1.5 text-sm transition",
            value === o.v ? "border-brand bg-brand-soft font-medium text-brand-deep" : "border-line bg-surface text-ink-2 hover:border-ink-4",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, sub, children, className }: { title?: string; sub?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-card border border-line bg-surface p-5 shadow-soft", className)}>
      {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
      <div className={cn(title && "mt-4")}>{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------- the form */
function ProposalForm({ form, set, check, showErrors }: { form: FormState; set: (p: Partial<FormState>) => void; check: Check; showErrors: boolean }) {
  const miss = (k: string) => showErrors && (check.missing.includes(k) || check.missingForm.includes(k));
  const err = (k: string) => check.errors[k] ?? (miss(k) ? "Required" : undefined);
  const toggleAud = (a: Audience) =>
    set({ audience: form.audience.includes(a) ? form.audience.filter((x) => x !== a) : [...form.audience, a] });

  return (
    <div className="space-y-5">
      <Card title="Event" sub="Fields marked * are required on the form.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Event name" required error={err("event_name")}>
              <input className={inputCls(!!err("event_name"))} value={form.event_name} onChange={(e) => set({ event_name: e.target.value })} />
            </Field>
          </div>
          <Field label="Start date" required error={err("start_date")}>
            <input type="date" className={inputCls(!!err("start_date"))} value={form.start_date} onChange={(e) => set({ start_date: e.target.value })} />
          </Field>
          <Field label="End date" error={err("end_date")}>
            <input type="date" className={inputCls(!!err("end_date"))} value={form.end_date} onChange={(e) => set({ end_date: e.target.value })} />
          </Field>
          <Field label="Location" required error={err("location")}>
            <input className={inputCls(!!err("location"))} value={form.location} onChange={(e) => set({ location: e.target.value })} />
          </Field>
          <Field label="Contact email" required error={err("contact_email")}>
            <input type="email" className={inputCls(!!err("contact_email"))} value={form.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card title="Used in the forecast" sub="These four decide which past events count as similar.">
        <div className="space-y-4">
          <Field label="Event type" required error={err("event_type")}>
            <Seg value={form.event_type} bad={!!err("event_type")} onChange={(v) => set({ event_type: v })}
              options={EVENT_TYPES.map((t) => ({ v: t, label: TYPE_LABEL[t] }))} />
          </Field>
          <Field label="Expected guests" required error={err("expected_guests")}
            hint={check.input ? `Size band: ${BAND_LABEL[guestBand(check.input.expected_guests)]}` : undefined}>
            <input inputMode="numeric" className={inputCls(!!err("expected_guests"))} value={form.expected_guests}
              onChange={(e) => set({ expected_guests: e.target.value.replace(/[^\d.]/g, "") })} placeholder="e.g. 1200" />
          </Field>
          <Field label="Audience" required hint="Pick all that apply" error={err("audience")}>
            <div className={cn("flex flex-wrap gap-1.5 rounded-lg", err("audience") && "ring-2 ring-danger-line ring-offset-2")}>
              {AUDIENCES.map((a) => (
                <button type="button" key={a} onClick={() => toggleAud(a)}
                  className={cn("rounded-full border px-3 py-1.5 text-sm transition",
                    form.audience.includes(a) ? "border-brand bg-brand-soft font-medium text-brand-deep" : "border-line bg-surface text-ink-2 hover:border-ink-4")}>
                  {form.audience.includes(a) ? "✓ " : ""}{AUD_LABEL[a]}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Grab booth at the event?" required error={err("booth")}>
            <Seg value={form.booth} bad={!!err("booth")} onChange={(v) => set({ booth: v })} options={[{ v: "yes", label: "Yes" }, { v: "no", label: "No" }]} />
          </Field>
          <Field label="Code type" hint="Chosen by Grab staff">
            <Seg value={form.code_type} onChange={(v) => set({ code_type: v })}
              options={[{ v: "pct50", label: "50% off, up to $3" }, { v: "pct30", label: "30% off, up to $2" }]} />
          </Field>
        </div>
      </Card>

      <Card title="The deal" sub="Required on the form, not used in the maths.">
        <div className="space-y-4">
          <Field label="What you ask from Grab" required error={err("key_ask")}>
            <textarea rows={2} className={inputCls(!!err("key_ask"))} value={form.key_ask} onChange={(e) => set({ key_ask: e.target.value })} />
          </Field>
          <Field label="What Grab gets in return" required error={err("in_return")}>
            <textarea rows={2} className={inputCls(!!err("in_return"))} value={form.in_return} onChange={(e) => set({ in_return: e.target.value })} />
          </Field>
          <Field label="Grab visibility" required error={err("visibility")}>
            <textarea rows={2} className={inputCls(!!err("visibility"))} value={form.visibility} onChange={(e) => set({ visibility: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Booth spot">
              <input className={inputCls()} value={form.booth_spot} onChange={(e) => set({ booth_spot: e.target.value })} placeholder="e.g. main entrance" />
            </Field>
            <Field label="Codes requested" error={err("codes_requested")}>
              <input inputMode="numeric" className={inputCls(!!err("codes_requested"))} value={form.codes_requested}
                onChange={(e) => set({ codes_requested: e.target.value.replace(/[^\d.]/g, "") })} />
            </Field>
          </div>
          <Field label="Summary">
            <textarea rows={2} className={inputCls()} value={form.summary} onChange={(e) => set({ summary: e.target.value })} />
          </Field>
        </div>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------- range rows */
function RangeRows({ value, closeCount }: { value: number; closeCount: number }) {
  const rows = [
    { n: "3 close", p: 0.2, active: closeCount === 3 },
    { n: "1–2 close", p: 0.3, active: closeCount === 1 || closeCount === 2 },
    { n: "0 close", p: 0.4, active: closeCount === 0, note: "low confidence" },
  ];
  const max = value * 1.5;
  const x = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const low = roundTo10(value * (1 - r.p));
        const high = roundTo10(value * (1 + r.p));
        return (
          <div key={r.n} className={cn("grid grid-cols-[92px_1fr] items-center gap-3 transition", !r.active && "opacity-35")}>
            <div className="text-xs leading-tight text-ink-2">
              <div className={cn("font-medium", r.active && "text-ink")}>{r.n}</div>±{r.p * 100}%{r.note && <span className="block text-warn">{r.note}</span>}
            </div>
            <div className="relative h-9">
              <div className={cn("absolute top-2.5 h-4 rounded border", r.active ? "border-[#e2683c] bg-[#fde3d6]" : "border-line bg-muted-soft")}
                style={{ left: x(low), width: `calc(${x(high)} - ${x(low)})` }} />
              <div className="absolute top-1 h-7 w-1 -translate-x-1/2 rounded bg-ink" style={{ left: x(value) }} />
              <span className="absolute top-2.5 -translate-x-full pr-1.5 text-xs font-semibold tabular-nums" style={{ left: x(low) }}>{usd(low)}</span>
              <span className="absolute top-2.5 pl-1.5 text-xs font-semibold tabular-nums" style={{ left: x(high) }}>{usd(high)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------- match table */
function Box({ children, tone }: { children: ReactNode; tone: "new" | "same" | "diff" }) {
  return (
    <div className={cn("truncate rounded-md border px-2 py-1.5 text-center text-xs",
      tone === "new" && "border-[#8b80d9] bg-[#e6e3fb]",
      tone === "same" && "border-line bg-surface",
      tone === "diff" && "border-[#e2683c] bg-[#fde3d6]")}>
      {children}
    </div>
  );
}

function EventRow({ name, sub, e, m, distance }: { name: string; sub?: string; e: PastEvent; m: Matches; distance: number }) {
  const t = (ok: boolean) => (ok ? "same" : "diff") as "same" | "diff";
  return (
    <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))_44px] items-center gap-2">
      <div className="min-w-0 text-xs"><div className="truncate font-medium text-ink">{name}</div>{sub && <div className="truncate text-ink-3">{sub}</div>}</div>
      <Box tone={t(m.event_type)}>{TYPE_LABEL[e.event_type]}</Box>
      <Box tone={t(m.guest_band)}>{BAND_LABEL[guestBand(e.guests)]}</Box>
      <Box tone={t(m.audience)}>{e.audience.map((a) => AUD_LABEL[a]).join(", ")}</Box>
      <Box tone={t(m.booth)}>{e.booth ? "Yes" : "No"}</Box>
      <div className="text-center text-base font-semibold tabular-nums">{distance}</div>
    </div>
  );
}

function MatchTable({ input, r }: { input: ForecastInput; r: Extract<ForecastResult, { status: "ok" }> }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))_44px] gap-2 text-center text-[11px] font-semibold text-ink-2">
        <div /><div>Event type</div><div>Size</div><div>Audience</div><div>Booth</div><div>Distance</div>
      </div>
      <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))_44px] items-center gap-2">
        <div className="text-xs font-medium">New event</div>
        <Box tone="new">{TYPE_LABEL[input.event_type]}</Box>
        <Box tone="new">{BAND_LABEL[guestBand(input.expected_guests)]}</Box>
        <Box tone="new">{input.audience.map((a) => AUD_LABEL[a]).join(", ")}</Box>
        <Box tone="new">{input.booth ? "Yes" : "No"}</Box>
        <div />
      </div>
      <div className="space-y-2 rounded-xl border border-brand-line bg-brand-soft p-2">
        {r.neighbours.map((n) => (
          <EventRow key={n.event.event_id} name={n.event.event_name} sub={`${n.event.event_id} · ${n.event.guests.toLocaleString()} guests`}
            e={n.event} m={n.matches} distance={n.distance} />
        ))}
      </div>
      {r.runnersUp.length > 0 && (
        <div className="space-y-2 px-2 opacity-70">
          {r.runnersUp.map((s) => (
            <EventRow key={s.event.event_id} name={s.event.event_name} sub={`${s.event.event_id} · next closest, not used`}
              e={s.event} m={s.matches} distance={s.distance} />
          ))}
        </div>
      )}
      <p className="pt-1 text-xs text-ink-3">
        Green area = the 3 closest {r.codeType} events, used in the averages. Orange = different from the new event, adds 1 to the distance.
        Distance 0 or 1 = close match (at least 3 of 4 the same). Ties: closest guest count, then event id.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- the maths */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/60 p-3">
      <div className="mb-2 text-xs font-semibold text-ink-2">Step {n} · {title}</div>
      {children}
    </div>
  );
}
const Formula = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg border border-[#e2683c]/60 bg-[#fde3d6]/60 px-3 py-2 font-mono text-xs leading-relaxed text-ink">{children}</div>
);

function Maths({ r, codes }: { r: Extract<ForecastResult, { status: "ok" }>; codes: number }) {
  const ns = r.neighbours;
  const cost = costForecast(codes, r.useRate, r.avgDiscount, r.closeCount);
  return (
    <div className="space-y-3">
      <Step n={1} title="from each past event's redemption report">
        <div className="space-y-1.5">
          {ns.map((n) => (
            <div key={n.event.event_id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 text-xs tabular-nums">
              <span className="truncate text-ink-2">{n.event.event_name}</span>
              <span>{n.event.codes_claimed} ÷ {n.event.codes_issued} = <b>{pct(n.useRate)}</b> used</span>
              <span>{usd(n.event.total_discount_cost, 2)} ÷ {n.event.codes_claimed} = <b>{usd(n.avgDiscount, 2)}</b>/code</span>
            </div>
          ))}
        </div>
      </Step>
      <Step n={2} title="simple average of the 3">
        <div className="grid gap-2 sm:grid-cols-2">
          <Formula>Use rate = ({ns.map((n) => pct(n.useRate)).join(" + ")}) ÷ 3 = <b>{pct(r.useRate, 1)}</b></Formula>
          <Formula>Avg discount = ({ns.map((n) => usd(n.avgDiscount, 2)).join(" + ")}) ÷ 3 = <b>{usd(r.avgDiscount, 2)}</b></Formula>
        </div>
      </Step>
      <Step n={3} title="expected cost">
        <Formula>
          {codes.toLocaleString()} codes × {pct(r.useRate, 1)} × {usd(r.avgDiscount, 2)} = <b>{usd(cost.expectedCost, 2)}</b>
          <br />± {cost.pct * 100}% ({r.closeCount} of 3 close) → {usd(cost.low)} to {usd(cost.high)}
        </Formula>
      </Step>
      <Step n={4} title="starting point: suggested budget from guests">
        <div className="space-y-1.5">
          {ns.map((n) => (
            <div key={n.event.event_id} className="text-xs tabular-nums text-ink-2">
              {n.event.event_name}: {usd(n.event.total_discount_cost, 2)} ÷ {n.event.guests.toLocaleString()} guests = <b className="text-ink">{usd(n.costPerGuest, 3)}</b> per guest
            </div>
          ))}
          <Formula>
            ({ns.map((n) => usd(n.costPerGuest, 3)).join(" + ")}) ÷ 3 × {r.expectedGuests.toLocaleString()} guests = <b>{usd(r.budget, 2)}</b>
            <br />Suggested codes = {usd(r.budget, 2)} ÷ ({pct(r.useRate, 1)} × {usd(r.avgDiscount, 2)}) = <b>{r.suggestedCodes.toLocaleString()}</b> (rounded down)
          </Formula>
        </div>
      </Step>
    </div>
  );
}

/* --------------------------------------------------------- forecast panel */
function ForecastPanel({ check, result, staffCodes, setStaffCodes }: {
  check: Check; result: ForecastResult | null; staffCodes: string; setStaffCodes: (v: string) => void;
}) {
  if (!check.input || !result) {
    const todo = [...check.missing, ...(check.errors.expected_guests ? ["expected_guests"] : [])];
    return (
      <Card title="Live forecast">
        <p className="text-sm text-ink-2">The forecast appears as soon as these are filled in. Nothing is guessed.</p>
        <ul className="mt-3 space-y-1.5">
          {FORECAST_FIELDS.map((k) => {
            const done = !todo.includes(k);
            return (
              <li key={k} className={cn("flex items-center gap-2 text-sm", done ? "text-brand-dark" : "text-ink-3")}>
                <span className={cn("grid size-5 place-items-center rounded-full border text-[11px]", done ? "border-brand bg-brand text-white" : "border-line")}>{done ? "✓" : ""}</span>
                {FIELD_LABEL[k]}{k === "expected_guests" && check.errors.expected_guests && <span className="text-danger">: {check.errors.expected_guests}</span>}
              </li>
            );
          })}
        </ul>
      </Card>
    );
  }
  if (result.status !== "ok") {
    return (
      <Card title="Live forecast">
        <div className="rounded-lg border border-warn-line bg-warn-soft p-3 text-sm text-ink">
          <b>Not enough data.</b> Only {result.available} past {result.codeType} events, the forecast needs {result.needed}. No numbers are shown.
        </div>
      </Card>
    );
  }
  const r = result;
  const entered = staffCodes !== "" && Number.isInteger(Number(staffCodes)) && Number(staffCodes) >= 1;
  const codes = entered ? Number(staffCodes) : r.suggestedCodes;
  const c = costForecast(codes, r.useRate, r.avgDiscount, r.closeCount);
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-3">Forecast · expected cost</div>
            <div className="mt-1 text-4xl font-bold tabular-nums text-ink">{usd(c.expectedCost)}</div>
            <div className="mt-1 text-sm text-ink-2">
              Range <b className="tabular-nums">{usd(c.low)} – {usd(c.high)}</b> · ±{c.pct * 100}% · {r.closeCount} of 3 close
            </div>
          </div>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium",
            c.lowConfidence ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand-deep")}>
            {c.lowConfidence ? "Low confidence" : r.closeCount === 3 ? "Good match" : "Partial match"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-canvas p-3 text-center">
          <div><div className="text-[11px] text-ink-3">Codes</div><div className="font-semibold tabular-nums">{codes.toLocaleString()}</div></div>
          <div><div className="text-[11px] text-ink-3">Use rate</div><div className="font-semibold tabular-nums">{pct(r.useRate, 1)}</div></div>
          <div><div className="text-[11px] text-ink-3">Avg discount</div><div className="font-semibold tabular-nums">{usd(r.avgDiscount, 2)}</div></div>
        </div>

        <label className="mt-4 flex items-center gap-3 text-sm">
          <span className="shrink-0 font-medium">Codes to issue</span>
          <input inputMode="numeric" className={inputCls()} value={staffCodes} placeholder={`${r.suggestedCodes} suggested`}
            onChange={(e) => setStaffCodes(e.target.value.replace(/\D/g, ""))} />
          {entered && <button type="button" className="shrink-0 text-xs text-info hover:underline" onClick={() => setStaffCodes("")}>Use suggested</button>}
        </label>

        <div className="mt-5"><RangeRows value={c.expectedCost} closeCount={r.closeCount} /></div>

        <div className="mt-4 rounded-xl border border-line p-3 text-sm">
          <div className="text-xs font-semibold text-ink-3">Starting point (from guests)</div>
          <div className="mt-0.5 tabular-nums">
            Suggested budget <b>{usd(r.budget)}</b> · range {usd(r.budgetLow)} – {usd(r.budgetHigh)} · {r.suggestedCodes.toLocaleString()} suggested codes
          </div>
        </div>

        <p className="mt-4 text-sm text-ink-2">
          In the 3 most similar past {r.codeType} events ({r.closeCount} of 3 close matches) {pct(r.useRate)} of codes were used at about{" "}
          {usd(r.avgDiscount, 2)} each, so {codes.toLocaleString()} {entered ? "entered" : "suggested"} codes should cost about {usd(c.expectedCost)} ({usd(c.low)}–{usd(c.high)}).
          {c.lowConfidence && " Low confidence: none of them is a close match."}
        </p>
      </Card>

      <Card title="How KNN finds the 3 closest events" sub="Every orange box differs from the new event and adds 1. Smallest total = closest.">
        <MatchTable input={check.input} r={r} />
      </Card>

      <Card title="How we calculate the forecast" sub="Every number below comes from the 3 events above. No weights, no scores.">
        <Maths r={r} codes={codes} />
      </Card>
    </div>
  );
}

/* --------------------------------------------------------------- app */
interface Submitted { at: string; name: string; codes: number; cost: number; low: number; high: number; source: string }

export default function ForecastApp() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [source, setSource] = useState<"synthetic" | "diagram">("synthetic");
  const [staffCodes, setStaffCodes] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [submitted, setSubmitted] = useState<Submitted[]>([]);
  const [flash, setFlash] = useState<string | null>(null);

  const set = (p: Partial<FormState>) => { setForm((f) => ({ ...f, ...p })); setFlash(null); };
  const history = source === "diagram" ? DIAGRAM_HISTORY : SYNTHETIC_HISTORY;
  const check = useMemo(() => checkForm(form), [form]);
  const result = useMemo(() => (check.input ? forecast(check.input, history) : null), [check.input, history]);

  function loadDiagram() {
    setForm(DIAGRAM_FORM); setSource("diagram"); setStaffCodes(""); setShowErrors(false); setFlash(null);
  }
  function reset() {
    setForm(EMPTY_FORM); setStaffCodes(""); setShowErrors(false); setFlash(null);
  }
  function submit() {
    setShowErrors(true);
    const blocking = check.missing.length + check.missingForm.length + Object.keys(check.errors).length;
    if (blocking || !result || result.status !== "ok") {
      setFlash(null);
      return;
    }
    const codes = staffCodes ? Number(staffCodes) : result.suggestedCodes;
    const c = costForecast(codes, result.useRate, result.avgDiscount, result.closeCount);
    setSubmitted((s) => [{ at: new Date().toLocaleTimeString(), name: form.event_name, codes, cost: c.expectedCost, low: c.low, high: c.high,
      source: source === "diagram" ? "slide sample" : "past_events.csv" }, ...s]);
    setFlash(`Submitted "${form.event_name}" with a forecast of ${usd(c.expectedCost)} (${usd(c.low)}–${usd(c.high)}).`);
    setShowErrors(false);
  }

  const blockingList = [...check.missing, ...check.missingForm].map((k) => FIELD_LABEL[k]);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-5 py-3">
          <div className="mr-auto">
            <div className="text-lg font-bold text-ink">EventDesk <span className="text-brand">forecast</span></div>
            <div className="text-xs text-ink-3">Fill in the proposal. The forecast updates as you type.</div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-3">Past events:</span>
            <Seg value={source} onChange={(v) => { setSource(v); setFlash(null); }}
              options={[{ v: "synthetic", label: `past_events.csv (${SYNTHETIC_HISTORY.length})` }, { v: "diagram", label: `Slide sample (${DIAGRAM_HISTORY.length})` }]} />
          </div>
          <button type="button" onClick={loadDiagram} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium hover:border-ink-4">Load slide example</button>
          <button type="button" onClick={reset} className="rounded-lg px-3 py-2 text-sm text-ink-2 hover:text-ink">Clear</button>
        </div>
        <div className="bg-warn-soft px-5 py-1 text-center text-[11px] text-warn">Synthetic and sample data only, not real Grab results.</div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-5 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-5">
          <ProposalForm form={form} set={set} check={check} showErrors={showErrors} />
          <div className="rounded-card border border-line bg-surface p-5 shadow-soft">
            {flash && <div className="mb-3 rounded-lg border border-brand-line bg-brand-soft px-3 py-2 text-sm text-brand-deep">✓ {flash}</div>}
            {showErrors && blockingList.length > 0 && (
              <div className="mb-3 rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">
                Still needed: {blockingList.join(", ")}
              </div>
            )}
            {showErrors && result?.status === "not_enough_data" && (
              <div className="mb-3 rounded-lg border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">No forecast for this code type yet, so it can't be submitted.</div>
            )}
            <button type="button" onClick={submit} className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-dark">
              Submit proposal
            </button>
          </div>

          {submitted.length > 0 && (
            <Card title="Submitted in this session" sub="Kept in the page only. Nothing is sent anywhere.">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="text-ink-3"><tr><th className="pb-1">Time</th><th>Event</th><th>Codes</th><th>Forecast</th><th>Range</th><th>Data</th></tr></thead>
                <tbody>
                  {submitted.map((s, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="py-1.5">{s.at}</td><td>{s.name}</td><td>{s.codes.toLocaleString()}</td>
                      <td className="font-semibold">{usd(s.cost)}</td><td>{usd(s.low)}–{usd(s.high)}</td><td className="text-ink-3">{s.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <ForecastPanel check={check} result={result} staffCodes={staffCodes} setStaffCodes={setStaffCodes} />
          <p className="mt-3 text-center text-[11px] text-ink-4">
            KNN, K = 3, Hamming distance on 4 attributes · ranges ±{rangePct(3) * 100}/{rangePct(1) * 100}/{rangePct(0) * 100}% · same rules as forecast/model.py
          </p>
        </div>
      </main>
    </div>
  );
}
