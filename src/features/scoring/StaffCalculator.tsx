import { useEffect, useRef, useState } from "react";
import { useProposals } from "@/store/proposalStore";
import type { OfferTerms, Proposal, ProposalStatus } from "@/types/proposal";
import { useOfferBasis, type OfferBasis } from "@/features/scoring/offerBasis";
import { costLabel, offerLabel, pickedAsks, termsOf } from "@/shared/domain/scheme";
import { PARTNER_KINDS, askById, guestLabel, proposalRef, type CounterAsk } from "@/shared/domain/partner";
import { inReview, staffStatus } from "@/shared/domain/status";
import { countdown, daysUntil, eventOver, formatDates, formatDay } from "@/shared/format/dates";
import { OfferEditor } from "@/features/offers/OfferEditor";
import { BudgetCard, ForecastChanged } from "@/features/scoring/AiReview";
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
        {guestLabel(p.audienceSize)} guests · {PARTNER_KINDS[p.partnerKind].short.toLowerCase()}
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
          {s ? offerLabel(s).split(", up to")[0] : "Not started"}
        </p>
        <p className="tnum text-[13px] text-ink">{s ? costLabel(s) : "—"}</p>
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

interface CalculatorProps {
  proposal: Proposal;
  saved?: OfferTerms;
  onSave: (terms: OfferTerms | undefined) => void;
}

/** The builder starts from the forecast, so it waits for it. */
function Calculator(props: CalculatorProps) {
  const basis = useOfferBasis(props.proposal, { terms: props.saved });
  return basis.loading ? (
    <Card className="p-5 text-[13px] text-ink-3">Working out the forecast…</Card>
  ) : (
    <Builder {...props} basis={basis} />
  );
}

function Builder({ proposal, saved, onSave, basis }: CalculatorProps & { basis: OfferBasis }) {
  const reviewing = inReview(proposal.status);

  // What was set here before, else the last offer on the table (a countered
  // proposal), else the AI's recommendation, which follows the forecast.
  const [local, setLocal] = useState(saved);
  const prior = proposal.offer && termsOf(proposal.offer);
  const terms = local ?? prior ?? basis.terms;
  // Only an open review has an offer still to send.
  const latest = useRef(terms);
  useEffect(() => {
    latest.current = terms;
  });
  const setTerms = (next: OfferTerms) => {
    latest.current = next;
    setLocal(next);
    if (reviewing) onSave(next);
  };

  /** Only the last change asked for counts, whichever answers first. */
  const asked = useRef(0);
  const [failed, setFailed] = useState(false);
  async function resize(work: Promise<OfferTerms>) {
    const turn = ++asked.current;
    setFailed(false);
    try {
      const next = await work;
      if (turn === asked.current) setTerms(next);
    } catch {
      if (turn === asked.current) setFailed(true);
    }
  }

  // Every ask the AI suggested, plus any carried over from an earlier offer.
  const asks: CounterAsk[] = [
    ...basis.asks,
    ...terms.asks
      .filter((id) => !basis.asks.some((a) => a.id === id))
      .map((id) => askById(id))
      .filter((a) => a !== undefined),
  ];

  return (
    <div className="grid gap-4">
      <div className="min-w-0 space-y-4">
          {basis.update && (
            <ForecastChanged
              update={basis.update}
              guests={basis.guests}
              onTake={(take) => {
                asked.current += 1;
                const next = take(local ?? prior);
                if (next) setTerms(next);
              }}
            />
          )}
          <BudgetCard
            terms={terms}
            suggested={basis.suggested(terms.scheme.discountId)}
            forecast={basis.forecast(terms.scheme.discountId)}
            reason={basis.reason(terms.scheme.discountId)}
            onRetry={basis.retry}
            cashAsk={pickedAsks(proposal.keyAsk).cash}
            cashForecast={basis.cash}
            cashReason={basis.cashReason}
          />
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
        <fieldset disabled={!reviewing}>
        <OfferEditor
          proposal={proposal}
          guests={basis.guests}
          onGuests={(n) => void resize(basis.changeGuests(n, () => latest.current))}
          guestsError={failed ? "The forecast did not update. Try again." : null}
          terms={terms}
          onChange={setTerms}
          onReset={() => void resize(basis.reset())}
          asks={asks}
          forecast={basis.forecast(terms.scheme.discountId)}
          cashForecast={basis.cash}
          rates={basis.rates}
        />
        </fieldset>
      </div>
    </div>
  );
}
