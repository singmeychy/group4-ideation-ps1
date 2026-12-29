import { useEffect, useRef, useState, type ReactNode } from "react";
import type { OfferTerms, PromoScheme, Proposal } from "@/types/proposal";
import { guestLabel, type CounterAsk } from "@/shared/domain/partner";
import type { CashForecastOk, ForecastOk } from "@/features/scoring/forecast";
import { DISCOUNTS, discountById, usd } from "@/shared/domain/promo";
import {
  askedCodes,
  avgDiscount,
  cashOf,
  codesCost,
  maxCodes,
  pickedAsks,
  setCash,
  setTotal,
  totalFromParts,
} from "@/shared/domain/scheme";
import Icon from "@/shared/ui/Icon";
import ForecastMath, { CashMath } from "@/features/scoring/ForecastMath";
import { PanelHead } from "@/features/scoring/AiReview";
import { AiLabel, Button, Card, FieldLabel } from "@/shared/ui/ui";
import { inputClass } from "@/shared/ui/styles";
import { cn } from "@/shared/ui/cn";

/**
 * The recommended offer, every field editable. One total in two parts: cash,
 * which Grab pays in full, and codes, which cost only what gets used. A new
 * total or cash amount re-sizes the codes; a new code count or discount moves
 * the total. lib/scheme.ts holds those rules.
 */
export function OfferEditor({
  proposal: p,
  guests,
  onGuests,
  guestsError,
  terms,
  onChange,
  onReset,
  asks,
  forecast,
  cashForecast,
  rates,
}: {
  proposal: Proposal;
  /** The guest count the offer is sized on. */
  guests: number;
  onGuests: (guests: number) => void;
  guestsError: string | null;
  terms: OfferTerms;
  onChange: (terms: OfferTerms) => void;
  onReset: () => void;
  /** Every ask worth making, ticked or not. */
  asks: CounterAsk[];
  /** The forecast for the chosen discount, when there is one. */
  forecast: ForecastOk | null;
  /** What similar events got in cash, when there is a forecast. */
  cashForecast: CashForecastOk | null;
  /** What the forecast knows about a discount; null keeps the use rate as is. */
  rates: ((discountId: string) => Pick<PromoScheme, "useRate" | "avgDiscount">) | null;
}) {
  const s = terms.scheme;
  const cash = cashOf(s);
  const cashAsk = pickedAsks(p.keyAsk).cash;
  const codesAsked = askedCodes(p);
  const discount = discountById(s.discountId);
  const max = maxCodes({ ...p, audienceSize: guests }, s.perUser);
  /** Money alone never buys more codes than this. Staff can still type more. */
  const most = codesAsked ?? max;

  /** Staff typed the number of codes, so the budget did not set it. */
  const [typed, setTyped] = useState(false);
  // Open from the start: the amount should be checked, not just taken.
  const [why, setWhy] = useState(true);
  const [whyCash, setWhyCash] = useState(true);
  const byBudget = (next: OfferTerms) => {
    setTyped(false);
    onChange(next);
  };

  /** An offer that was cash alone has no use rate yet, so it is filled in. */
  const priced: OfferTerms =
    s.useRate > 0 || !rates ? terms : { ...terms, scheme: { ...s, ...rates(s.discountId) } };

  const setScheme = (patch: Partial<OfferTerms["scheme"]>) =>
    onChange({ ...terms, scheme: { ...s, ...patch } });

  const setCodes = (codes: number) => {
    setTyped(true);
    onChange(totalFromParts({ ...priced, scheme: { ...priced.scheme, codes } }));
  };

  function setDiscount(discountId: string) {
    const next = { ...terms, scheme: { ...s, discountId, ...(rates ? rates(discountId) : {}) } };
    if (codesAsked) onChange(totalFromParts(next));
    else byBudget(setTotal(next, terms.value, most));
  }

  function toggleAsk(id: string) {
    onChange({
      ...terms,
      asks: terms.asks.includes(id) ? terms.asks.filter((a) => a !== id) : [...terms.asks, id],
    });
  }

  const num = (v: string) => Math.max(0, Number(v.replace(/[^0-9]/g, "")) || 0);

  return (
    <Card className="p-5">
      <PanelHead
        icon="ticket"
        title="Offer"
        subtitle="Cash, promo codes, or a split of both"
        right={
          <button
            onClick={() => {
              setTyped(false);
              onReset();
            }}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-dark hover:underline"
          >
            <Icon name="refresh" size={12} />
            Reset
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <FieldLabel label="Guests" hint={`proposal says ${guestLabel(p.audienceSize)}`}>
          <NumberInput
            value={guests}
            min={1}
            onCommit={(n) => {
              setTyped(false);
              onGuests(n);
            }}
          />
          {guestsError && (
            <span role="alert" className="mt-1 block text-[12px] text-danger">
              {guestsError}
            </span>
          )}
        </FieldLabel>
        <FieldLabel label="Total budget (USD)" hint="cash + codes">
          <NumberInput value={terms.value} onCommit={(n) => byBudget(setTotal(priced, n, most))} />
        </FieldLabel>
      </div>

      <Part icon="wallet" title="Cash" about="Grab pays all of it">
        <FieldLabel
          label="Amount (USD)"
          hint={[
            cashForecast && `forecast ${usd(cashForecast.amount)}`,
            cashAsk
              ? cashAsk.amount
                ? `proposal asks ${cashAsk.amount}`
                : "proposal asks for cash, amount not given"
              : "not asked for",
          ]
            .filter(Boolean)
            .join(" · ")}
          className="sm:col-span-2"
        >
          <NumberInput value={cash} onCommit={(n) => byBudget(setCash(priced, n, most))} />
        </FieldLabel>

        {cashForecast && (cashAsk || cash > 0) && (
          <div className="min-w-0 border-t border-line pt-3 sm:col-span-2">
            <WhyToggle open={whyCash} onToggle={() => setWhyCash((v) => !v)}>
              How much cash is fair
            </WhyToggle>
            {whyCash && (
              <div className="mt-3">
                <CashMath forecast={cashForecast} eventName={p.eventName} />
              </div>
            )}
          </div>
        )}
      </Part>

      <Part icon="ticket" title="Promo codes" about="Grab pays only for the ones used">
        <FieldLabel
          label="Number of codes"
          hint={
            codesAsked
              ? `proposal asks ${codesAsked.toLocaleString()}`
              : `max ${max.toLocaleString()} (${s.perUser === 1 ? "one" : s.perUser} per guest)`
          }
        >
          <input
            inputMode="numeric"
            value={s.codes}
            onChange={(e) => setCodes(Math.min(num(e.target.value), 999_999))}
            className={cn(inputClass, "tnum")}
          />
        </FieldLabel>

        <FieldLabel label="Discount" hint={`${discount.kind} · cap $${discount.cap}`}>
          <select value={s.discountId} onChange={(e) => setDiscount(e.target.value)} className={inputClass}>
            {DISCOUNTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </FieldLabel>

        {s.codes > 0 && (
          <>
            <FieldLabel label="Codes per user">
              <select
                value={s.perUser}
                onChange={(e) => setScheme({ perUser: Number(e.target.value) })}
                className={inputClass}
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "One per user" : `${n} per user`}
                  </option>
                ))}
              </select>
            </FieldLabel>

            <FieldLabel label="Ride area">
              <input
                value={s.rideArea}
                onChange={(e) => setScheme({ rideArea: e.target.value })}
                className={inputClass}
              />
            </FieldLabel>

            <FieldLabel label="Valid from">
              <DateInput value={s.validFrom} max={s.validTo} onChange={(v) => setScheme({ validFrom: v })} />
            </FieldLabel>

            <FieldLabel label="Valid to">
              <DateInput value={s.validTo} min={s.validFrom} onChange={(v) => setScheme({ validTo: v })} />
            </FieldLabel>
          </>
        )}

        {forecast && (
          <div className="min-w-0 border-t border-line pt-3 sm:col-span-2">
            <WhyToggle open={why} onToggle={() => setWhy((v) => !v)}>
              {s.codes > 0 ? "Why this amount" : "What a promo code would cost"}
            </WhyToggle>
            {why && (
              <div className="mt-3">
                <ForecastMath
                  forecast={forecast}
                  eventName={p.eventName}
                  terms={terms}
                  codesAsked={codesAsked}
                  typed={typed}
                />
              </div>
            )}
          </div>
        )}
      </Part>

      <CostBreakdown
        terms={terms}
        spread={forecast?.range_pct ?? null}
        limit={codesAsked ? `the ${codesAsked.toLocaleString()} they asked for` : "one per guest"}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <FieldLabel label="Other support (optional)" hint="one per line" className="sm:col-span-2">
          <textarea
            rows={2}
            value={terms.inKind.join("\n")}
            onChange={(e) => onChange({ ...terms, inKind: e.target.value.split("\n") })}
            placeholder="e.g. Branded Grab pickup point at the venue"
            className={cn(inputClass, "resize-none")}
          />
        </FieldLabel>
      </div>

      <p className="mb-2 mt-5 text-[12px] font-medium text-ink-3">
        Grab asks back
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {asks.map((a) => {
          const on = terms.asks.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggleAsk(a.id)}
              title={a.message}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px] transition-colors",
                on
                  ? "border-brand-line bg-brand-soft text-ink"
                  : "border-line bg-surface text-ink-3 hover:border-ink-4"
              )}
            >
              <span
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded border",
                  on ? "border-brand bg-brand text-white" : "border-line"
                )}
              >
                {on && <Icon name="check" size={11} />}
              </span>
              {a.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- DraftCard */

export function DraftCard({
  text,
  onChange,
  onRegenerate,
  drafting,
  stale,
  error,
}: {
  text: string;
  onChange: (text: string) => void;
  onRegenerate: () => void;
  drafting: boolean;
  /** The offer changed after the reviewer edited the text by hand. */
  stale: boolean;
  /** Why the draft did not come back. The text can still be typed by hand. */
  error?: string | null;
}) {
  return (
    <Card className="p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Icon name="pen" size={15} className="shrink-0 text-ink-4" />
        <h4 className="text-[13px] font-medium text-ink">Draft counterproposal</h4>
        <AiLabel />
        <Button
          size="sm"
          variant="secondary"
          icon="refresh"
          className="ml-auto"
          disabled={drafting}
          onClick={onRegenerate}
        >
          {drafting ? "Drafting…" : "Regenerate"}
        </Button>
      </div>

      {stale && (
        <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          You updated the offer terms after editing this message — click Regenerate to sync.
        </p>
      )}

      {error && !drafting && (
        <p role="alert" className="mb-2 flex items-start gap-1.5 rounded-lg bg-danger-soft px-2.5 py-1.5 text-[12px] text-danger">
          <Icon name="info" size={12} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      {drafting ? (
        <div className="space-y-2 rounded-xl border border-line bg-canvas p-3">
          {[100, 92, 70, 96, 60, 88].map((w, i) => (
            <div
              key={i}
              className="h-3 rounded bg-muted-soft"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
      ) : (
        <textarea
          value={text}
          onChange={(e) => onChange(e.target.value)}
          rows={14}
          className={cn(inputClass, "resize-y text-[13px] leading-relaxed")}
        />
      )}
    </Card>
  );
}

const MOST = 1_000_000;

/**
 * Waits for a pause in typing or for the field to be left, so half a number
 * is never worked out: "1" on the way to "1,500" would move everything else.
 */
function NumberInput({
  value,
  min = 0,
  onCommit,
}: {
  value: number;
  min?: number;
  onCommit: (n: number) => void;
}) {
  /** What is being typed; null when the field shows the figure in use. */
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The offer may change during the pause, so the newest handler is the one used.
  const commit = useRef<(typed: string) => void>(() => {});
  useEffect(() => {
    commit.current = (typed) => {
      clearTimeout(timer.current);
      const n = Number(typed);
      if (typed !== "" && n >= min && n <= MOST && n !== value) onCommit(n);
    };
  });

  function leave() {
    if (text !== null) commit.current(text);
    setText(null);
  }

  return (
    <input
      inputMode="numeric"
      value={text ?? value}
      onChange={(e) => {
        const typed = e.target.value.replace(/[^0-9]/g, "").slice(0, 7);
        setText(typed);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit.current(typed), 800);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") leave();
      }}
      onBlur={leave}
      className={cn(inputClass, "tnum font-medium")}
    />
  );
}

/** Opens and closes the working behind a figure. */
function WhyToggle({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-dark hover:underline"
    >
      {children}
      <Icon name="chevron-down" size={12} className={cn("transition-transform", open && "rotate-180")} />
    </button>
  );
}

/** One half of the offer: cash, or codes. */
function Part({
  icon,
  title,
  about,
  children,
}: {
  icon: "wallet" | "ticket";
  title: string;
  about: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-4 rounded-xl border border-line p-3.5">
      <h5 className="mb-3 flex flex-wrap items-center gap-x-2 text-[13px] font-medium text-ink">
        <Icon name={icon} size={14} className="text-ink-4" />
        {title}
        <span className="text-[12px] font-normal text-ink-3">{about}</span>
      </h5>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** What each part should cost and what they come to, with the sum shown. */
function CostBreakdown({
  terms,
  spread,
  limit,
}: {
  terms: OfferTerms;
  spread: number | null;
  /** What stops the codes using up the rest of the total, in words. */
  limit: string;
}) {
  const s = terms.scheme;
  const cash = cashOf(s);
  const codes = codesCost(s);
  const known = s.codes === 0 || s.useRate > 0;
  const total = cash + codes;
  const each = s.useRate * avgDiscount(s);
  // Under one code's worth is only rounding.
  const left = known ? terms.value - total : 0;
  const near10 = (n: number) => usd(Math.round(n / 10) * 10);

  return (
    <div className="tnum mt-4 rounded-xl bg-canvas px-3.5 py-3 text-[13px]">
      <Line label="Cash" how="paid in full" value={usd(cash)} />
      <Line
        label="Promo codes"
        how={
          s.codes === 0
            ? "none"
            : known
              ? `${s.codes.toLocaleString()} codes × ${(s.useRate * 100).toFixed(1)}% used × $${avgDiscount(s).toFixed(2)}`
              : "not enough data to estimate the cost of this discount"
        }
        value={known ? `${s.codes > 0 ? "≈ " : ""}${usd(codes)}` : "—"}
      />
      <div className="mt-2 border-t border-line pt-2">
        <Line
          strong
          label="Expected total"
          how={
            known && s.codes > 0 && spread !== null
              ? `likely ${near10(cash + codes * (1 - spread))} – ${near10(cash + codes * (1 + spread))}`
              : ""
          }
          value={known ? `${s.codes > 0 ? "≈ " : ""}${usd(total)}` : `${usd(cash)} + codes`}
        />
      </div>
      {left > Math.max(each, 1) && (
        <p className="mt-2 flex items-start gap-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="mt-0.5 shrink-0" />
          {each > 0
            ? `${usd(left)} of the total is not used: codes stop at ${limit}. Lower the total, add cash, or type more codes.`
            : `${usd(left)} of the total is not used. Lower the total or add cash.`}
        </p>
      )}
    </div>
  );
}

function Line({ label, how, value, strong }: { label: string; how: string; value: string; strong?: boolean }) {
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 py-0.5", strong ? "font-medium text-ink" : "text-ink-2")}>
      <span>{label}</span>
      <span className="text-[12px] font-normal text-ink-3">{how}</span>
      <span className="ml-auto font-medium text-ink">{value}</span>
    </p>
  );
}

/** A date field that reads "3 Jan 2027"; the native picker does the choosing. */
function DateInput({
  value,
  min,
  max,
  onChange,
}: {
  value: string;
  min?: string;
  max?: string;
  onChange: (v: string) => void;
}) {
  const label = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Pick a date";
  return (
    <div className={cn(inputClass, "relative flex items-center")}>
      <span className={value ? "text-ink" : "text-ink-4"}>{label}</span>
      <Icon name="calendar" size={14} className="ml-auto text-ink-4" />
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </div>
  );
}
