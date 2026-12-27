import { useEffect, useMemo, useState } from "react";
import { useProposals } from "@/store/proposalStore";
import { fetchEstimateApi, type Forecast } from "@/features/proposals/proposalsApi";
import { isOffline } from "@/shared/api/api";
import type { OfferTerms, Proposal, ProposalStatus } from "@/types/proposal";
import { meritValue } from "@/shared/domain/valuation";
import { recommendScheme, schemeCost } from "@/shared/domain/scheme";
import { discountById, usd } from "@/shared/domain/promo";
import { PARTNER_KINDS, askById, proposalRef, type CounterAsk } from "@/shared/domain/partner";
import { inReview, staffStatus } from "@/shared/domain/status";
import { countdown, daysUntil, eventOver, formatDates, formatDay } from "@/shared/format/dates";
import { OfferEditor } from "@/features/offers/OfferEditor";
import { ValueEstimateCard } from "@/features/scoring/AiReview";
import { SponsorshipBudget } from "@/features/scoring/SponsorshipBudget";
import Icon from "@/shared/ui/Icon";
import { Badge, Button, Card } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";

/**
 * Offers: with no event picked, a list of every proposal that can carry an
 * offer; with one picked, the builder for it. What is set for a proposal
 * still in review is what its "Send" button sends. Nothing is sent here.
 */
export default function StaffCalculator({
  pickedId,
  onPick,
  drafts,
  onDraft,
  onOpenProposal,
}: {
  pickedId: string | null;
  /** Opens the builder for one proposal, or with null goes back to the list. */
  onPick: (id: string | null) => void;
  drafts: Record<string, OfferTerms>;
  /** Saves (or, with undefined, clears) the offer set for one proposal. */
  onDraft: (id: string, terms: OfferTerms | undefined) => void;
  onOpenProposal: (id: string) => void;
}) {
  const { proposals } = useProposals();
  const proposal = proposals.find((p) => p.id === pickedId);

  if (!proposal) return <OffersList drafts={drafts} onPick={onPick} />;

  const status = staffStatus[proposal.status];
  return (
    <div className="space-y-4">
      <div>
        <button
          onClick={() => onPick(null)}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-3 hover:text-ink"
        >
          <Icon name="arrow-left" size={14} />
          Offers
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="min-w-0 text-xl font-medium text-ink">
            {proposal.eventName}
            <span className="text-ink-4"> · {proposalRef(proposal.id)}</span>
          </h2>
          <Badge tone={status.tone}>{status.label}</Badge>
          <Button
            size="sm"
            variant="secondary"
            icon="arrow-left"
            className="ml-auto"
            onClick={() => onOpenProposal(proposal.id)}
          >
            Back to proposal
          </Button>
        </div>
        <EventFacts proposal={proposal} />
      </div>

      {/* A fresh scratchpad per event, so switching never carries edits over. */}
      <Calculator
        key={proposal.id}
        proposal={proposal}
        saved={drafts[proposal.id]}
        onSave={(terms) => onDraft(proposal.id, terms)}
      />
    </div>
  );
}

function EventFacts({ proposal: p }: { proposal: Proposal }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-ink-2">
      <span className="inline-flex items-center gap-1.5">
        <Icon name="calendar" size={14} className="text-ink-4" />
        {formatDates(p.date, p.endDate)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Icon name="users" size={14} className="text-ink-4" />
        {p.audienceSize.toLocaleString()} guests · {PARTNER_KINDS[p.partnerKind].short.toLowerCase()}
      </span>
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <Icon name="location" size={14} className="shrink-0 text-ink-4" />
        <span className="truncate">{p.location}</span>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------ OffersList */

type OfferStage = "drafts" | "sent" | "accepted";

/** Which offer tab a proposal sits in; New, Approved and Declined have none. */
function offerStage(s: ProposalStatus): OfferStage | null {
  if (s === "in_review" || s === "organizer_countered") return "drafts";
  if (s === "offer_sent") return "sent";
  if (s === "offer_accepted" || s === "pending_approval" || s === "approved" || s === "agreement_sent")
    return "accepted";
  return null;
}

const OFFER_TABS: { id: OfferStage; label: string }[] = [
  { id: "drafts", label: "Drafts" },
  { id: "sent", label: "Sent" },
  { id: "accepted", label: "Accepted" },
];

const PAGE = 20;
const LIST_GRID = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1fr)]";

function OffersList({
  drafts,
  onPick,
}: {
  drafts: Record<string, OfferTerms>;
  onPick: (id: string) => void;
}) {
  const { proposals } = useProposals();
  const [tab, setTab] = useState<OfferStage>("drafts");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const eligible = proposals.filter((p) => offerStage(p.status) !== null);
  const q = query.trim().toLowerCase();
  // Soonest first: upcoming events by start date, finished ones after them.
  const soon = (p: Proposal) =>
    eventOver(p.date, p.endDate) ? 1e6 - daysUntil(p.date) : daysUntil(p.date);
  const list = eligible
    .filter((p) => offerStage(p.status) === tab)
    .filter(
      (p) =>
        !q ||
        [p.eventName, p.contactEmail, proposalRef(p.id)]
          .join(" ")
          .toLowerCase()
          .includes(q)
    )
    .sort((a, b) => soon(a) - soon(b));

  return (
    <div className="space-y-4">
      <label className="relative block">
        <Icon
          name="search"
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4"
        />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Search event, organizer or GP-code"
          className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
        />
      </label>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {OFFER_TABS.map((t) => {
          const n = eligible.filter((p) => offerStage(p.status) === t.id).length;
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setShown(PAGE);
              }}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                on
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink-2 hover:border-ink-4"
              )}
            >
              {t.label}
              <span className={cn("tnum text-[11px]", on ? "text-white/80" : "text-ink-4")}>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <Card className="p-8 text-center">
          <Icon name="check-circle" size={22} className="mx-auto text-brand" />
          <p className="mt-2 text-[13px] font-medium text-ink-2">Nothing here</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden items-center gap-3 border-b border-line bg-canvas px-4 py-1.5 text-[11px] font-medium text-ink-4 lg:flex">
            <div className={cn("grid min-w-0 flex-1 items-center gap-3", LIST_GRID)}>
              <span>Event</span>
              <span>Offer</span>
              <span>Expected cost</span>
              <span className="flex items-center gap-1">
                Starts in
                <Icon name="chevron-down" size={11} />
              </span>
            </div>
          </div>
          <div className="divide-y divide-line">
            {list.slice(0, shown).map((p) => (
              <OfferRow
                key={p.id}
                proposal={p}
                terms={offerStage(p.status) === "drafts" ? drafts[p.id] : p.offer}
                onOpen={() => onPick(p.id)}
              />
            ))}
          </div>
          {list.length > shown && (
            <button
              onClick={() => setShown((n) => n + PAGE)}
              className="w-full border-t border-line px-4 py-2.5 text-[13px] font-medium text-brand-dark transition-colors hover:bg-canvas"
            >
              Show more · {list.length - shown} left
            </button>
          )}
        </Card>
      )}
    </div>
  );
}

function OfferRow({
  proposal: p,
  terms,
  onOpen,
}: {
  proposal: Proposal;
  /** The offer set or sent; undefined while nothing has been started. */
  terms?: OfferTerms;
  onOpen: () => void;
}) {
  const when = countdown(p.date, p.endDate);
  const s = terms?.scheme;
  return (
    <button
      onClick={onOpen}
      aria-label={`Open the offer for ${p.eventName}`}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted-soft/50"
    >
      <div className={cn("grid min-w-0 flex-1 gap-1.5 lg:items-center lg:gap-3", LIST_GRID)}>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium leading-snug text-ink">{p.eventName}</p>
          <p className="truncate text-[12px] text-ink-3">{p.contactEmail}</p>
        </div>
        <p className={cn("tnum truncate text-[13px]", s ? "text-ink" : "text-ink-4")}>
          {s
            ? `${s.codes.toLocaleString()} codes · ${discountById(s.discountId).label.split(",")[0]}`
            : "Not started"}
        </p>
        <p className="tnum text-[13px] text-ink">{s ? `≈ ${usd(schemeCost(s))}` : "—"}</p>
        <div className="min-w-0">
          <p
            className={cn(
              "tnum text-[13px] font-medium",
              when.tone === "soon" ? "text-warn" : when.tone === "past" ? "text-ink-4" : "text-ink"
            )}
          >
            {when.label}
          </p>
          <p className="tnum truncate text-[12px] text-ink-4">{formatDates(p.date, p.endDate)}</p>
        </div>
      </div>
    </button>
  );
}

function Calculator({
  proposal,
  saved,
  onSave,
}: {
  proposal: Proposal;
  saved?: OfferTerms;
  onSave: (terms: OfferTerms | undefined) => void;
}) {
  const { pastDeals, scoring } = useProposals();
  const estimate = useMemo(
    () => meritValue(proposal, pastDeals, scoring),
    [proposal, pastDeals, scoring]
  );
  const rec = useMemo(
    () => recommendScheme(proposal, estimate.mid, pastDeals),
    [proposal, estimate.mid, pastDeals]
  );
  const reviewing = inReview(proposal.status);

  // Starts from what was set here before, else the last offer on the table
  // (a countered proposal), else the AI's recommendation.
  const [terms, setLocal] = useState<OfferTerms>(() => {
    if (saved) return saved;
    if (proposal.offer) {
      const { value, scheme, asks, inKind } = proposal.offer;
      return { value, scheme, asks, inKind };
    }
    return rec.terms;
  });
  // Only an open review has an offer still to send.
  const setTerms = (next: OfferTerms) => {
    setLocal(next);
    if (reviewing) onSave(next);
  };

  // Every ask the AI suggested, plus any carried over from an earlier offer.
  const asks: CounterAsk[] = [
    ...rec.asks,
    ...terms.asks
      .filter((id) => !rec.asks.some((a) => a.id === id))
      .map((id) => askById(id))
      .filter((a) => a !== undefined),
  ];

  return (
    <div className="grid gap-4">
      <div className="min-w-0 space-y-4">
        <ForecastCard
          proposalId={proposal.id}
          guests={proposal.audienceSize}
          offerCost={Math.round(schemeCost(terms.scheme))}
          codeType={terms.scheme.discountId}
          codes={terms.scheme.codes}
          reviewing={reviewing}
          onUseSuggested={(suggested) =>
            setTerms({ ...terms, scheme: { ...terms.scheme, codes: suggested } })
          }
        />
        <ValueEstimateCard estimate={estimate} />
      </div>
      <div className="min-w-0 space-y-2">
        {!reviewing && (
          <p className="flex items-start gap-1.5 rounded-card border border-line bg-canvas p-3 text-[12px] text-ink-3">
            <Icon name="info" size={14} className="mt-px shrink-0" />
            {proposal.offer
              ? `Sent ${formatDay(proposal.offer.sentAt)} · read-only, changes won't be saved`
              : "Declined · read-only, changes won't be saved"}
          </p>
        )}
        <OfferEditor
          proposal={proposal}
          terms={terms}
          onChange={setTerms}
          onReset={() => setTerms(rec.terms)}
          asks={asks}
          estimate={estimate}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ ForecastCard */

/**
 * Live cost forecast from the EventDesk AI service (`GET /proposals/:id/estimate`).
 * Updates whenever staff change the discount type or number of codes.
 */
function ForecastCard({
  proposalId,
  guests,
  offerCost,
  codeType,
  codes,
  reviewing,
  onUseSuggested,
}: {
  proposalId: string;
  guests: number;
  offerCost: number;
  codeType: string;
  codes: number;
  reviewing: boolean;
  onUseSuggested: (codes: number) => void;
}) {
  const requestKey = `${proposalId}:${codeType}:${codes}`;
  const [state, setState] = useState<{
    key: string;
    forecast?: Forecast;
    error?: string;
  } | null>(null);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      void fetchEstimateApi(proposalId, { codeType, codes: codes > 0 ? codes : undefined })
        .then((forecast) => {
          if (live) setState({ key: requestKey, forecast });
        })
        .catch((err) => {
          if (!live) return;
          setState({
            key: requestKey,
            error:
              isOffline(err) || !(err instanceof Error)
                ? "The forecast service is not available right now."
                : err.message,
          });
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [proposalId, codeType, codes, requestKey]);

  const loading = state?.key !== requestKey;
  const forecast = state?.forecast;
  const error = state?.key === requestKey ? state.error : undefined;

  return (
    <div className="space-y-4">
      {!error && forecast?.status === "ok" && (
        <SponsorshipBudget forecast={forecast} guests={guests} offer={offerCost} />
      )}
      <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="chart" size={15} className="shrink-0 text-brand" />
        <h4 className="text-[13px] font-medium text-ink">Cost forecast</h4>
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-dark">
          EventDesk AI
        </span>
        {loading && (
          <span className="ml-auto text-[11px] text-ink-4">Updating…</span>
        )}
        {!loading && forecast?.status === "ok" && forecast.low_confidence && (
          <span className="ml-auto">
            <Badge tone="warn">Low confidence</Badge>
          </span>
        )}
      </div>

      {error ? (
        <p className="mt-2.5 flex items-start gap-1.5 text-[12px] text-ink-3">
          <Icon name="info" size={14} className="mt-px shrink-0 text-ink-4" />
          {error}
        </p>
      ) : !forecast ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-canvas" />
          ))}
        </div>
      ) : forecast.status === "missing_fields" ? (
        <p className="mt-2.5 text-[12px] text-warn">
          {forecast.message}
          {forecast.missing.length > 0 ? ` Missing: ${forecast.missing.join(", ")}.` : ""}
        </p>
      ) : forecast.status === "not_enough_data" ? (
        <p className="mt-2.5 flex items-start gap-1.5 text-[12px] text-ink-3">
          <Icon name="info" size={14} className="mt-px shrink-0 text-ink-4" />
          {forecast.message}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-[11px] text-ink-3">Expected cost</p>
              <p className="tnum mt-0.5 text-lg font-semibold text-ink">
                {usd(Math.round(forecast.expected_cost))}
              </p>
              <p className="tnum text-[11px] text-ink-4">
                {usd(Math.round(forecast.expected_cost_low))} –{" "}
                {usd(Math.round(forecast.expected_cost_high))}
              </p>
            </div>
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-[11px] text-ink-3">Expected use</p>
              <p className="tnum mt-0.5 text-lg font-semibold text-ink">
                {Math.round(forecast.use_rate * 100)}%
              </p>
              <p className="tnum text-[11px] text-ink-4">
                ~${forecast.avg_discount.toFixed(2)} / used code
              </p>
            </div>
            <div className="col-span-2 rounded-xl bg-canvas p-3 sm:col-span-1">
              <p className="text-[11px] text-ink-3">Suggested codes</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <p className="tnum text-lg font-semibold text-ink">
                  {forecast.suggested_codes.toLocaleString()}
                </p>
                {reviewing && codes !== forecast.suggested_codes && (
                  <button
                    type="button"
                    onClick={() => onUseSuggested(forecast.suggested_codes)}
                    className="text-[11px] font-medium text-brand-dark hover:underline"
                  >
                    Use
                  </button>
                )}
              </div>
              <p className="tnum text-[11px] text-ink-4">
                Budget {usd(Math.round(forecast.budget))}
              </p>
            </div>
          </div>

          {forecast.explanation && (
            <p className="text-[12px] leading-relaxed text-ink-2">{forecast.explanation}</p>
          )}

          {forecast.closest_events.length > 0 && (
            <div className="space-y-1.5 border-t border-line pt-2.5">
              <p className="text-[11px] font-medium text-ink-4">
                Closest past events ({forecast.closest_events.length})
              </p>
              <div className="divide-y divide-line rounded-xl border border-line bg-canvas/50">
                {forecast.closest_events.map((ev) => (
                  <div
                    key={ev.event_id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{ev.event_name}</p>
                      <p className="text-[11px] text-ink-4">
                        {ev.guests.toLocaleString()} guests · {ev.codes_claimed}/{ev.codes_issued}{" "}
                        codes used ({Math.round(ev.use_rate * 100)}%)
                      </p>
                    </div>
                    <span className="tnum shrink-0 font-medium text-ink-2">
                      {usd(Math.round(ev.total_discount_cost))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      </Card>
    </div>
  );
}
