import type { Proposal } from "../types/proposal";
import { aiSummary, organizerChecks, LARGE_EVENT, type CheckStatus } from "../lib/review";
import type { Sign, ValueEstimate } from "../lib/valuation";
import { PARTNER_KINDS, SEGMENT_LABELS } from "../lib/partner";
import { dealUseRate } from "../data/pastDeals";
import { usd } from "../lib/promo";
import Icon, { type IconName } from "./Icon";
import { AiLabel, Card } from "./ui";
import { cn } from "../lib/cn";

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
      <h4 className="text-[13px] font-semibold text-ink">{title}</h4>
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

/* ------------------------------------------------------------- AI summary */

export function AiSummaryCard({ proposal }: { proposal: Proposal }) {
  return (
    <Card className="p-3.5">
      <CardHead
        icon="sparkle"
        title="AI summary"
        right={<AiLabel>AI summary · check the proposal</AiLabel>}
      />
      <p className="text-[13px] leading-relaxed text-ink-2">
        {aiSummary(proposal).join(" ")}
      </p>
    </Card>
  );
}

/** Stands in for the AI cards while the proposal is being read. */
export function ReadingCard() {
  return (
    <Card className="p-3.5">
      <CardHead icon="sparkle" title="Reading the proposal…" />
      <div className="space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-muted-soft" />
        <div className="h-3 w-11/12 animate-pulse rounded bg-muted-soft" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted-soft" />
      </div>
      <p className="mt-3 text-[11.5px] text-ink-4">
        Summarising, checking the organizer and comparing past deals.
      </p>
    </Card>
  );
}

/* --------------------------------------------------------- Organizer check */

const CHECK_VIEW: Record<CheckStatus, { icon: IconName; label: string; tone: string }> = {
  found: { icon: "check-circle", label: "Found", tone: "text-brand-dark" },
  unclear: { icon: "info", label: "Check", tone: "text-warn" },
  "not-found": { icon: "x", label: "Not found", tone: "text-ink-4" },
};

export function OrganizerCheckCard({ proposal }: { proposal: Proposal }) {
  const checks = organizerChecks(proposal);
  const large = proposal.audienceSize >= LARGE_EVENT;
  return (
    <Card className="p-3.5">
      <CardHead
        icon="shield"
        title="Organizer check"
        right={
          <span className="text-[11px] text-ink-4">
            {large ? "Large event · full check" : "Smaller event · lighter check"}
          </span>
        }
      />
      <ul className="divide-y divide-line">
        {checks.map((c) => {
          const view = CHECK_VIEW[c.status];
          return (
            <li key={c.label} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
              <Icon name={view.icon} size={16} className={cn("mt-px shrink-0", view.tone)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                  <span className="font-semibold text-ink">{c.label}</span>
                  <span className={cn("text-[11px] font-semibold", view.tone)}>{view.label}</span>
                </p>
                <p className="text-[12px] text-ink-3">{c.detail}</p>
                <span
                  title="Mock source — not a real link"
                  className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-[11px] text-info underline decoration-dotted underline-offset-2"
                >
                  <Icon name="external" size={11} className="shrink-0" />
                  <span className="truncate">{c.source}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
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
  return (
    <Card className="p-3.5">
      <CardHead icon="wallet" title="Value estimate" right={<AiLabel>AI estimate</AiLabel>} />

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Low", value: low },
          { label: "Mid", value: mid },
          { label: "High", value: high },
        ].map((x) => (
          <div
            key={x.label}
            className={cn(
              "rounded-xl border px-2 py-2",
              x.label === "Mid" ? "border-info-line bg-info-soft" : "border-line bg-canvas"
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-4">
              {x.label}
            </p>
            <p
              className={cn(
                "tnum mt-0.5 font-bold text-ink",
                x.label === "Mid" ? "text-xl" : "text-[15px]"
              )}
            >
              {usd(x.value)}
            </p>
          </div>
        ))}
      </div>

      <ul className="mt-3 space-y-1.5">
        {estimate.reasons.map((r) => (
          <li key={r.key} className="flex items-start gap-2 text-[12.5px] text-ink-2">
            <span
              className={cn(
                "tnum mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[12px] font-bold leading-none",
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

      <div className="mt-3 border-t border-line pt-3">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-4">
          Most similar past deals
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
                  <p className="truncate text-[12.5px] font-semibold text-ink">
                    {deal.name}
                    {deal.fromPortal && (
                      <span className="ml-1.5 text-[10.5px] font-medium text-info">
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
                  <p className="tnum text-[12.5px] font-semibold text-ink">
                    {usd(deal.valueGiven)}
                  </p>
                  <p className="tnum text-[10.5px] text-ink-4">
                    {rate === null ? "no results" : `${Math.round(rate * 100)}% codes used`} ·{" "}
                    {Math.round(similarity * 100)}% alike
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-3 text-[11px] leading-snug text-ink-4">
        Estimate from proposal details and similar past deals. Staff set the final value.
      </p>
    </Card>
  );
}
