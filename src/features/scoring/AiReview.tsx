import { useState } from "react";
import type { Sign, ValueEstimate } from "@/shared/domain/valuation";
import type { CashForecastOk, ForecastOk } from "@/features/scoring/forecast";
import type { ForecastUpdate } from "@/features/scoring/offerBasis";
import { PARTNER_KINDS, SEGMENT_LABELS } from "@/shared/domain/partner";
import { dealUseRate } from "@/data/pastDeals";
import type { OfferTerms } from "@/types/proposal";
import { discountById, usd } from "@/shared/domain/promo";
import { avgDiscount, cashOf, codesCost } from "@/shared/domain/scheme";
import { PastEventName } from "@/features/scoring/ForecastMath";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { Button, Card } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";

/**
 * The AI's first three jobs on a proposal: read it back, check the
 * organizer, and estimate what it merits. Each card says it is AI work, and
 * none of them says what to decide.
 */

function CardHead({
  icon,
  title,
  right,
}: {
  icon: IconName;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-2">
      <Icon name={icon} size={15} className="shrink-0 text-ink-4" />
      <h4 className="text-[13px] font-medium text-ink">{title}</h4>
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

/**
 * The header shared by the Offer builder's two panels, so they read as a
 * pair: icon, title, one line under it, and an optional action on the right.
 */
export function PanelHead({
  icon,
  title,
  subtitle,
  right,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-2.5">
      <Icon name={icon} size={16} className="mt-0.5 shrink-0 text-ink-4" />
      <div className="min-w-0 flex-1">
        <h4 className="text-[15px] font-medium leading-snug text-ink">{title}</h4>
        {subtitle && <p className="text-[12px] text-ink-3">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

/** Stands in for the AI cards while the proposal is being read. */
export function ReadingCard() {
  return (
    <Card className="p-3.5">
      <CardHead icon="sparkle" title="Reading the proposal…" />
      <div className="space-y-2">
        <div className="h-3 w-full rounded bg-muted-soft" />
        <div className="h-3 w-11/12 rounded bg-muted-soft" />
        <div className="h-3 w-3/4 rounded bg-muted-soft" />
      </div>
      <p className="mt-3 text-[12px] text-ink-4">
        Reading the proposal
      </p>
    </Card>
  );
}

/* ---------------------------------------------------------- Value estimate */

const SIGN_TONE: Record<Sign, string> = {
  "+": "bg-brand-soft text-brand-dark",
  "−": "bg-warn-soft text-warn",
  "·": "bg-muted-soft text-ink-3",
};

/** The moment: one figure, and the range it sits in drawn as a bar. */
function BudgetBar({ low, mid, high }: { low: number; mid: number; high: number }) {
  return (
    <>
      <p className="tnum text-[28px] font-medium leading-none text-ink">{usd(mid)}</p>
      <div className="relative mt-3 h-1.5 rounded-full bg-brand-line">
        <div
          className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-dark"
          style={{ left: `${high > low ? ((mid - low) / (high - low)) * 100 : 50}%` }}
        />
      </div>
      <div className="tnum mt-1.5 flex justify-between text-[11px] text-ink-4">
        <span>{usd(low)}</span>
        <span>{usd(high)}</span>
      </div>
    </>
  );
}

/** The budget as one bar and one line per part, so the parts visibly add up to it. */
function BudgetSplit({ parts }: { parts: { label: string; how: string; amount: number; color: string }[] }) {
  const total = parts.reduce((sum, x) => sum + x.amount, 0);
  return (
    <>
      <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted-soft" aria-hidden>
        {parts
          .filter((x) => x.amount > 0)
          .map((x) => (
            <div key={x.label} className={x.color} style={{ width: `${(x.amount / total) * 100}%` }} />
          ))}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {parts.map((x) => (
          <li key={x.label} className="flex items-baseline gap-2 py-2 text-[13px]">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", x.color)} aria-hidden />
            <span className="font-medium text-ink">{x.label}</span>
            <span className="min-w-0 text-[12px] text-ink-3">{x.how}</span>
            <span className="tnum ml-auto font-medium text-ink">{usd(x.amount)}</span>
            <span className="tnum w-10 shrink-0 text-right text-[12px] text-ink-3">
              {total > 0 ? `${Math.round((x.amount / total) * 100)}%` : "—"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The whole budget of the offer and how it divides into cash and promo codes.
 * It follows the offer below as staff change it. How the codes were worked out
 * is shown beside them, in the offer itself.
 */
export function BudgetCard({
  terms,
  suggested,
  forecast: f,
  reason,
  onRetry,
  cashAsk,
  cashForecast,
  cashReason,
}: {
  /** The offer as it stands. */
  terms: OfferTerms;
  /** The total this proposal started from. */
  suggested: number;
  forecast: ForecastOk | null;
  reason: string | null;
  onRetry: () => void;
  /** The cash in the proposal: null when not asked for, amount null when none was given. */
  cashAsk: { amount: string | null } | null;
  /** What similar events got in cash. */
  cashForecast: CashForecastOk | null;
  cashReason: string | null;
}) {
  const s = terms.scheme;
  const cash = cashOf(s);
  const known = s.codes === 0 || s.useRate > 0;
  const total = terms.value;
  // Rounded so the parts add up to the total; less than one code's cost is rounding.
  const spare = total - cash - codesCost(s);
  const unused = spare > Math.max(s.useRate * avgDiscount(s), 1) ? Math.round(spare) : 0;
  const codes = Math.max(0, total - cash - unused);
  const changed = total !== suggested;
  const near10 = (n: number) => usd(Math.round(n / 10) * 10);
  /** An offer without codes rests on the cash forecast, and any other on both. */
  const missing = s.codes > 0 && !f ? reason : cashAsk && !cashForecast ? cashReason : null;
  const about = changed
    ? `Your offer. The suggestion is ${usd(suggested)}`
    : s.codes === 0
      ? cashForecast
        ? cashForecast.method === "share_of_ask"
          ? `${Math.round(cashForecast.average_share * 100)}% of their ask, the share similar past events got`
          : "The average similar past events were paid, a rough guide"
        : "Cash as they asked"
      : cash > 0
        ? "Cash and promo codes, both from similar past events"
        : "The forecast for promo codes, from similar past events";
  const cashHow = [
    cashAsk ? (cashAsk.amount ? `they asked for ${cashAsk.amount}` : "asked for, no amount given") : "not asked for",
    cashForecast && (cashAsk || cash > 0) && `forecast ${usd(cashForecast.amount)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const parts = [
    {
      label: "Cash",
      how: cashHow,
      amount: cash,
      color: "bg-brand-dark",
    },
    {
      label: "Promo codes",
      how: s.codes > 0 ? `${s.codes.toLocaleString()} codes · ${discountById(s.discountId).label}` : "none",
      amount: codes,
      color: "bg-brand-line",
    },
    ...(unused > 0 ? [{ label: "Not used yet", how: "add cash or codes", amount: unused, color: "bg-ink-4" }] : []),
  ];

  return (
    <Card className="p-5">
      <PanelHead
        icon="wallet"
        title={changed || missing ? "Budget" : "Suggested budget"}
        subtitle={about}
        right={
          !missing ? undefined : (
            <Button size="sm" variant="secondary" icon="refresh" onClick={onRetry}>
              Try again
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className={cn("tnum text-[28px] font-medium leading-none", known && total > 0 ? "text-ink" : "text-ink-4")}>
          {known && total > 0 ? usd(total) : "—"}
        </p>
        {f && s.codes > 0 && unused === 0 && (
          <p className="tnum text-[12px] text-ink-3">
            likely cost {near10(cash + codes * (1 - f.range_pct))} – {near10(cash + codes * (1 + f.range_pct))}
          </p>
        )}
        {s.codes === 0 && cashForecast && total > 0 && (
          <p className="tnum text-[12px] text-ink-3">
            similar events point to {usd(cashForecast.range_low)} – {usd(cashForecast.range_high)}
          </p>
        )}
      </div>
      {known && <BudgetSplit parts={parts} />}
      {missing && <p className="mt-3 text-[12px] text-ink-3">{missing}</p>}
      {cash > 0 && cashForecast?.low_confidence && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          Low confidence in the cash amount: no past event is a close match
        </p>
      )}
      {s.codes > 0 && f?.low_confidence && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          Low confidence in the promo code cost: no past event is a close match
        </p>
      )}
    </Card>
  );
}

export function ValueEstimateCard({
  estimate,
  eventName,
}: {
  estimate: ValueEstimate;
  eventName: string;
}) {
  const { low, mid, high } = estimate;
  const [why, setWhy] = useState(false);
  return (
    <Card className="p-5">
      <PanelHead
        icon="wallet"
        title="Suggested budget"
        subtitle={`Based on ${estimate.similar.length} similar event${estimate.similar.length === 1 ? "" : "s"}`}
      />

      <BudgetBar low={low} mid={mid} high={high} />

      <button
        onClick={() => setWhy((v) => !v)}
        aria-expanded={why}
        className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-brand-dark hover:underline"
      >
        Why this amount
        <Icon name="chevron-down" size={12} className={cn("transition-transform", why && "rotate-180")} />
      </button>
      {why && (
      <ul className="mt-2 space-y-1.5">
        {estimate.reasons.map((r) => (
          <li key={r.key} className="flex items-start gap-2 text-[13px] text-ink-2">
            <span
              className={cn(
                "tnum mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[12px] font-medium leading-none",
                SIGN_TONE[r.sign]
              )}
              aria-label={r.sign === "+" ? "adds value" : r.sign === "−" ? "lowers value" : "neutral"}
            >
              {r.sign}
            </span>
            <span className="min-w-0">
              <span className="text-ink-4">{r.label}: </span>
              {r.text}
            </span>
          </li>
        ))}
      </ul>
      )}

      <div className="mt-5 border-t border-line pt-5">
        <p className="mb-2 text-[12px] font-medium text-ink-3">
          Similar past events
        </p>
        <ul className="space-y-1.5">
          {estimate.similar.map(({ deal, similarity }) => {
            const rate = dealUseRate(deal);
            return (
              <li
                key={deal.id}
                className="flex items-center gap-2.5 rounded-lg bg-canvas px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink">
                    <PastEventName name={deal.name} eventName={eventName} />
                    {deal.fromPortal && (
                      <span className="text-[11px] font-medium text-info">
                        from this portal
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-ink-3">
                    {PARTNER_KINDS[deal.partnerKind].short} ·{" "}
                    {deal.guests.toLocaleString()} guests ·{" "}
                    {SEGMENT_LABELS[deal.audience].toLowerCase()}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tnum text-[13px] font-medium text-ink">
                    Grab gave {usd(deal.valueGiven)}
                  </p>
                  <p className="tnum text-[11px] text-ink-4">
                    {Math.round(similarity * 100)}% match ·{" "}
                    {rate === null ? "no results yet" : `${Math.round(rate * 100)}% of codes used`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

    </Card>
  );
}

/** New event data, or another reviewer's guest count, changed the forecast. Nothing moves until it is taken. */
export function ForecastChanged({
  update,
  guests,
  onTake,
}: {
  update: ForecastUpdate;
  /** The guest count the figures on the screen are for. */
  guests: number;
  onTake: (take: ForecastUpdate["take"]) => void;
}) {
  const { was, now } = update;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-info-line bg-info-soft p-3.5 text-[13px] text-ink-2"
    >
      <Icon name="refresh" size={14} className="shrink-0 text-info" />
      <p className="tnum min-w-0 flex-1">
        <span className="font-medium text-info">
          {update.guests !== guests
            ? `Another reviewer set the guests to ${update.guests.toLocaleString()}. `
            : "The past event data changed. "}
        </span>
        {was !== now
          ? `The suggested budget is now ${usd(now)}, it was ${usd(was)}.`
          : "The forecast behind this offer is different now."}
      </p>
      <Button size="sm" variant="secondary" onClick={() => onTake(update.take)}>
        Update
      </Button>
    </div>
  );
}
