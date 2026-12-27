import type { OfferTerms, Proposal } from "@/types/proposal";
import type { CounterAsk } from "@/shared/domain/partner";
import { DISCOUNTS, discountById, usd } from "@/shared/domain/promo";
import { codesFor, maxCodes, schemeCost } from "@/shared/domain/scheme";
import type { ValueEstimate } from "@/shared/domain/valuation";
import Icon from "@/shared/ui/Icon";
import { PanelHead } from "@/features/scoring/AiReview";
import { AiLabel, Button, Card, FieldLabel } from "@/shared/ui/ui";
import { inputClass } from "@/shared/ui/styles";
import { cn } from "@/shared/ui/cn";

/**
 * The recommended offer, every field editable. Changing the value or the
 * discount re-sizes the codes so the expected cost keeps tracking the value;
 * typing a code count directly overrides that.
 */
export function OfferEditor({
  proposal: p,
  terms,
  onChange,
  onReset,
  asks,
  estimate,
}: {
  proposal: Proposal;
  terms: OfferTerms;
  onChange: (terms: OfferTerms) => void;
  onReset: () => void;
  /** Every ask worth making, ticked or not. */
  asks: CounterAsk[];
  estimate: ValueEstimate;
}) {
  const s = terms.scheme;
  const discount = discountById(s.discountId);
  const cost = schemeCost(s);
  const max = maxCodes(p, s.perUser);

  const setScheme = (patch: Partial<OfferTerms["scheme"]>) =>
    onChange({ ...terms, scheme: { ...s, ...patch } });

  function setValue(value: number) {
    onChange({
      ...terms,
      value,
      scheme: { ...s, codes: codesFor(value, s.discountId, s.useRate, max) },
    });
  }

  function setDiscount(discountId: string) {
    setScheme({ discountId, codes: codesFor(terms.value, discountId, s.useRate, max) });
  }

  function toggleAsk(id: string) {
    onChange({
      ...terms,
      asks: terms.asks.includes(id) ? terms.asks.filter((a) => a !== id) : [...terms.asks, id],
    });
  }

  const num = (v: string) => Math.max(0, Number(v.replace(/[^0-9]/g, "")) || 0);
  // Expected cost and value should agree; a gap usually means the codes
  // were typed by hand or capped at one per guest.
  const gap = terms.value > 0 ? Math.abs(cost - terms.value) / terms.value : 0;

  return (
    <Card className="p-5">
      <PanelHead
        icon="ticket"
        title="Suggested offer"
        subtitle="From the budget and past use rates"
        right={
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-dark hover:underline"
          >
            <Icon name="refresh" size={12} />
            Reset
          </button>
        }
      />

      <p className="mb-2 text-[12px] font-medium text-ink-3">
        Promo scheme
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldLabel label="Budget (USD)" hint={`suggested ${usd(estimate.low)}–${usd(estimate.high)}`}>
          <input
            inputMode="numeric"
            value={terms.value}
            onChange={(e) => setValue(num(e.target.value))}
            className={cn(inputClass, "tnum font-medium")}
          />
        </FieldLabel>

        <FieldLabel label="Discount" hint={`${discount.kind} · cap $${discount.cap}`}>
          <select
            value={s.discountId}
            onChange={(e) => setDiscount(e.target.value)}
            className={inputClass}
          >
            {DISCOUNTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </FieldLabel>

        <FieldLabel label="Number of codes" hint={`max ${max.toLocaleString()} (${s.perUser === 1 ? "one" : s.perUser} per guest)`}>
          <input
            inputMode="numeric"
            value={s.codes}
            onChange={(e) => setScheme({ codes: num(e.target.value) })}
            className={cn(inputClass, "tnum")}
          />
        </FieldLabel>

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

        <FieldLabel label="Valid from">
          <DateInput
            value={s.validFrom}
            max={s.validTo}
            onChange={(v) => setScheme({ validFrom: v })}
          />
        </FieldLabel>

        <FieldLabel label="Valid to">
          <DateInput
            value={s.validTo}
            min={s.validFrom}
            onChange={(v) => setScheme({ validTo: v })}
          />
        </FieldLabel>

        <FieldLabel label="Ride area" className="sm:col-span-2">
          <input
            value={s.rideArea}
            onChange={(e) => setScheme({ rideArea: e.target.value })}
            className={inputClass}
          />
        </FieldLabel>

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

      {/* The numbers the scheme was sized on, said once. */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-canvas px-3.5 py-3 text-[13px]">
        <span className="tnum text-ink-3">
          <span className="font-medium text-ink">≈ {usd(cost)}</span> expected cost ·{" "}
          <span className="font-medium text-ink">~{Math.round(s.useRate * 100)}%</span> of codes used ·{" "}
          <span className="font-medium text-ink">~${discount.avgValue.toFixed(2)}</span> average discount
        </span>
        {gap > 0.15 && (
          <span className="flex items-center gap-1 text-warn">
            <Icon name="info" size={12} />
            Cost and value differ by {Math.round(gap * 100)}%
          </span>
        )}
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
  /** Why the last Regenerate failed, if it did. */
  error?: string;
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

      {error && !drafting && (
        <p
          role="alert"
          className="mb-2 flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1.5 text-[12px] text-warn"
        >
          <Icon name="info" size={12} className="shrink-0" />
          {error}
        </p>
      )}

      {stale && (
        <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          You updated the offer terms after editing this message — click Regenerate to sync.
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
