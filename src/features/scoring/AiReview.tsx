import { useState } from "react";
import type { Sign, ValueEstimate } from "@/shared/domain/valuation";
import { PARTNER_KINDS, SEGMENT_LABELS } from "@/shared/domain/partner";
import { dealUseRate } from "@/data/pastDeals";
import { usd } from "@/shared/domain/promo";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { Card } from "@/shared/ui/ui";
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
  subtitle: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-2.5">
      <Icon name={icon} size={16} className="mt-0.5 shrink-0 text-ink-4" />
      <div className="min-w-0 flex-1">
        <h4 className="text-[15px] font-medium leading-snug text-ink">{title}</h4>
        <p className="text-[12px] text-ink-3">{subtitle}</p>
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

export function ValueEstimateCard({ estimate }: { estimate: ValueEstimate }) {
  const { low, mid, high } = estimate;
  const [why, setWhy] = useState(false);
  return (
    <Card className="p-5">
      <PanelHead
        icon="wallet"
        title="Suggested budget"
        subtitle={`Based on ${estimate.similar.length} similar event${estimate.similar.length === 1 ? "" : "s"}`}
      />

      {/* The moment: one figure, and the range it sits in drawn as a bar. */}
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
                  <p className="truncate text-[13px] font-medium text-ink">
                    {deal.name}
                    {deal.fromPortal && (
                      <span className="ml-1.5 text-[11px] font-medium text-info">
                        from this portal
                      </span>
                    )}
                  </p>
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
