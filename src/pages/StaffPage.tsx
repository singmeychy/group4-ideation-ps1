import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { totalScore, verdict } from "../lib/score";
import type { ScoringConfig } from "../lib/scoring";
import { staffStatus } from "../lib/status";
import { formatDates } from "../lib/dates";
import { TRACKS, daysWaiting, proposalRef, reviewTrack } from "../lib/partner";
import type { Proposal } from "../types/proposal";
import ProposalDetail from "../components/ProposalDetail";
import StaffNav, { type StaffSection } from "../components/StaffNav";
import StaffOverview from "../components/StaffOverview";
import StaffPromos from "../components/StaffPromos";
import StaffScoring from "../components/StaffScoring";
import StaffMessages from "../components/StaffMessages";
import { useThreads } from "../lib/threads";
import Icon from "../components/Icon";
import { Badge, Card, Drawer } from "../components/ui";
import { cn } from "../lib/cn";

export default function StaffPage() {
  const { proposals } = useProposals();
  const threads = useThreads();
  const [section, setSection] = useState<StaffSection>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);

  const needsReview = proposals.filter((p) => p.status === "new").length;
  const activeThreads = threads.filter((t) => t.count > 0).length;

  function openProposal(id: string) {
    setSelectedId(id);
    setSection("proposals");
  }

  function openThread(id: string) {
    setThreadId(id);
    setSection("messages");
  }

  return (
    <div className="flex h-full flex-col sm:flex-row">
      <StaffNav
        section={section}
        onChange={setSection}
        counts={{ proposals: needsReview, messages: activeThreads }}
      />

      <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6">
          {section === "overview" && <StaffOverview onOpenProposal={openProposal} />}

          {section === "proposals" && (
            <ProposalsSection
              selectedId={selectedId}
              onSelect={setSelectedId}
              onOpenChat={openThread}
              onOpenPromos={() => setSection("promos")}
            />
          )}

          {section === "messages" && (
            <StaffMessages threadId={threadId} onSelect={setThreadId} />
          )}

          {section === "promos" && <StaffPromos />}
          {section === "scoring" && <StaffScoring />}
        </div>
      </main>
    </div>
  );
}

/* ----------------------------------------------------------- Proposals */

/** The slices a reviewer works in: the open queue first, history second. */
type Filter = "pending" | "negotiating" | "approved" | "declined" | "all";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "pending", label: "To review" },
  { id: "negotiating", label: "Negotiating" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
  { id: "all", label: "All" },
];

/**
 * Approved and declined are kept apart rather than lumped into "Decided":
 * the declined pile is what gets revisited when an organizer comes back with
 * a better offer, so it has to be reachable on its own.
 */
function matches(p: Proposal, f: Filter): boolean {
  switch (f) {
    case "all":
      return true;
    case "pending":
      return p.status === "new";
    case "negotiating":
      return p.status === "negotiating";
    case "approved":
      return p.status === "approved";
    case "declined":
      return p.status === "rejected";
  }
}

/**
 * The queue owns the full width; reviewing one proposal happens in a drawer
 * over it. Only one of the two ever asks for the reviewer's attention.
 */
function ProposalsSection({
  selectedId,
  onSelect,
  onOpenChat,
  onOpenPromos,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenChat: (proposalId: string) => void;
  onOpenPromos: () => void;
}) {
  const { proposals, dispatch, scoring } = useProposals();
  const [filter, setFilter] = useState<Filter>("pending");
  const [query, setQuery] = useState("");
  const [done, setDone] = useState<{ name: string; approved: boolean } | null>(null);

  // Unscored proposals (just submitted) float to the top, then highest fit.
  const sorted = [...proposals].sort((a, b) => {
    const sa = a.scores ? totalScore(a.scores, scoring) : 101;
    const sb = b.scores ? totalScore(b.scores, scoring) : 101;
    return sb - sa;
  });

  const q = query.trim().toLowerCase();
  const list = sorted
    .filter((p) => matches(p, filter))
    .filter(
      (p) =>
        q === "" ||
        [p.eventName, p.contactEmail, p.location, proposalRef(p.id)]
          .join(" ")
          .toLowerCase()
          .includes(q)
    );
  const selected = proposals.find((p) => p.id === selectedId) ?? null;
  // Position in the slice on screen, so the stepper matches what was scanned.
  const index = list.findIndex((p) => p.id === selectedId);

  /**
   * After a decision the drawer stays open and swaps to the next proposal
   * still waiting — closing and reopening on every call would be slower
   * than the two-pane view it replaced. It closes when the queue is clear.
   */
  function advance(decided: Proposal, approved: boolean) {
    setDone({ name: decided.eventName, approved });
    const next = sorted.find((p) => p.status === "new" && p.id !== decided.id);
    onSelect(next?.id ?? null);
  }

  /** Approve or decline straight from the row, without opening anything. */
  function decideInline(p: Proposal, approved: boolean) {
    dispatch({
      type: "setStatus",
      id: p.id,
      status: approved ? "approved" : "rejected",
    });
    setDone({ name: p.eventName, approved });
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-xl font-bold text-ink">Proposals</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          {proposals.length} submitted · highest fit first
        </p>
      </div>

      {/* Same-name events are common, so search covers organizer, venue
          and the reference code as well as the title. */}
      <label className="relative block">
        <Icon
          name="search"
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4"
        />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onSelect(null);
          }}
          placeholder="Search name, organizer, venue or GP-code"
          className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
        />
      </label>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {FILTERS.map((f) => {
          const n = proposals.filter((p) => matches(p, f.id)).length;
          const on = f.id === filter;
          return (
            <button
              key={f.id}
              onClick={() => {
                setFilter(f.id);
                onSelect(null);
                setDone(null);
              }}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                on
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink-2 hover:border-ink-4"
              )}
            >
              {f.label}
              <span className={cn("tnum text-[11px]", on ? "text-white/80" : "text-ink-4")}>
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {/* Behind the drawer the toast would be unreadable, so the drawer
          carries its own copy and this one covers the list view. */}
      {done && !selected && (
        <DecisionNote done={done} onDismiss={() => setDone(null)} />
      )}

      {list.length === 0 ? (
        <Card className="p-8 text-center">
          <Icon name="check-circle" size={22} className="mx-auto text-brand" />
          <p className="mt-2 text-[13px] font-semibold text-ink-2">Nothing here</p>
          <p className="mt-0.5 text-[11.5px] text-ink-4">No proposals in this view.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Column labels earn their space only once the row is wide
              enough to actually line up under them. */}
          <div className="hidden items-center gap-3 border-b border-line bg-canvas px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink-4 lg:flex">
            <span className="w-10 shrink-0 text-center">Fit</span>
            <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1.7fr)_minmax(0,0.95fr)_minmax(0,1.2fr)_84px_108px_116px] items-center gap-3">
              <span>Event</span>
              <span>Date</span>
              <span>Location</span>
              <span>Ask</span>
              <span>Track</span>
              <span>Status</span>
            </div>
            <span className="w-9 shrink-0 text-right">Wait</span>
            <span className="w-[58px] shrink-0" />
          </div>

          <div className="divide-y divide-line">
            {list.map((p) => (
              <QueueRow
                key={p.id}
                proposal={p}
                active={p.id === selectedId}
                onSelect={onSelect}
                onDecide={(approved) => decideInline(p, approved)}
              />
            ))}
          </div>
        </Card>
      )}

      <Drawer
        open={!!selected}
        onClose={() => onSelect(null)}
        label={selected ? `Review ${selected.eventName}` : "Review proposal"}
        header={
          <div className="flex min-w-0 items-center gap-1">
            <button
              onClick={() => onSelect(list[index - 1]!.id)}
              disabled={index <= 0}
              aria-label="Previous proposal"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-muted-soft disabled:text-line disabled:hover:bg-transparent"
            >
              <Icon name="arrow-left" size={17} />
            </button>
            <span className="tnum text-[12.5px] font-semibold text-ink-2">
              {index >= 0 ? `${index + 1} of ${list.length}` : "Review"}
            </span>
            <button
              onClick={() => onSelect(list[index + 1]!.id)}
              disabled={index < 0 || index >= list.length - 1}
              aria-label="Next proposal"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-muted-soft disabled:text-line disabled:hover:bg-transparent"
            >
              <Icon name="arrow-right" size={17} />
            </button>
          </div>
        }
      >
        {done && (
          <div className="shrink-0 px-3 pt-3">
            <DecisionNote done={done} onDismiss={() => setDone(null)} />
          </div>
        )}
        {selected && (
          <ProposalDetail
            key={selected.id}
            proposal={selected}
            onOpenChat={() => onOpenChat(selected.id)}
            onOpenPromos={onOpenPromos}
            onDecided={(status) => advance(selected, status === "approved")}
          />
        )}
      </Drawer>
    </div>
  );
}

/* -------------------------------------------------------- DecisionNote */

/** Confirms the call just made, since the proposal leaves the slice at once. */
function DecisionNote({
  done,
  onDismiss,
}: {
  done: { name: string; approved: boolean };
  onDismiss: () => void;
}) {
  return (
    <div className="animate-rise flex items-center gap-2 rounded-card border border-brand-line bg-brand-soft px-3.5 py-2.5">
      <Icon
        name={done.approved ? "check-circle" : "x"}
        size={16}
        className="shrink-0 text-brand-dark"
      />
      <p className="min-w-0 flex-1 text-[12.5px] text-ink-2">
        <span className="font-semibold">{done.name}</span>{" "}
        {done.approved ? "approved" : "declined"}
      </p>
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 rounded-full p-1 text-ink-4 hover:bg-white/60"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------ QueueRow */

/**
 * The score should read as its verdict at a glance, before any label does —
 * and a weak one must not be coloured like a strong one.
 */
function scoreTone(score: number | null, cfg: ScoringConfig): string {
  if (score === null) return "text-ink-4";
  switch (verdict(score, cfg)) {
    case "approve":
      return "text-brand-dark";
    case "negotiate":
      return "text-ink";
    case "decline":
      return "text-danger";
  }
}

/** One proposal on one line: fit, who, when, the ask, lane, age. */
function QueueRow({
  proposal,
  active,
  onSelect,
  onDecide,
}: {
  proposal: Proposal;
  active: boolean;
  onSelect: (id: string) => void;
  /** Approve or decline without opening the drawer. */
  onDecide: (approved: boolean) => void;
}) {
  const { scoring } = useProposals();
  const score = proposal.scores ? totalScore(proposal.scores, scoring) : null;
  const status = staffStatus[proposal.status];
  const track = TRACKS[reviewTrack(proposal, scoring)];
  const waiting = daysWaiting(proposal);
  const overdue = waiting >= 7 && proposal.status === "new";
  // Nothing is pending on a proposal that has been decided: it is not being
  // scored, and nobody needs to open its deck any more.
  const open = proposal.status === "new" || proposal.status === "negotiating";

  return (
    <div
      className={cn(
        "group relative transition-colors",
        active ? "bg-brand-soft/60" : "hover:bg-muted-soft/50"
      )}
    >
      {/* Stretched behind the content so the whole row is one target,
          while the quick-decision buttons stay separately clickable. */}
      <button
        onClick={() => onSelect(proposal.id)}
        aria-label={`Review ${proposal.eventName}`}
        className="absolute inset-0 z-0 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand"
      />
      <div className="pointer-events-none relative z-10 flex items-start gap-3 px-4 py-2 lg:items-center">
        <div className="w-10 shrink-0 text-center">
          {score === null ? (
            open ? (
              <span
                title="Being scored"
                className="mx-auto block h-2 w-2 animate-pulse rounded-full bg-brand"
              />
            ) : (
              <span className="text-[13px] text-ink-4">—</span>
            )
          ) : (
            <p className={cn("tnum text-lg font-bold leading-none", scoreTone(score, scoring))}>
              {score}
            </p>
          )}
        </div>

        <div className="grid min-w-0 flex-1 gap-0.5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,0.95fr)_minmax(0,1.2fr)_84px_108px_116px] lg:items-center lg:gap-3">
          {/* Room for the age and the quick decisions, which float over
              this line on a phone. */}
          <div className="min-w-0 pr-[86px] lg:pr-0">
            <p className="truncate text-[13.5px] font-semibold leading-snug text-ink">
              {proposal.eventName}
            </p>
            <p className="truncate text-[11.5px] text-ink-3">{proposal.contactEmail}</p>
          </div>

          {/* Stacked on a phone these were a line each, seven deep. Grouped
              here and dissolved back into grid cells at lg, so one row is
              one line on a wide screen and three on a narrow one. */}
          <div className="flex min-w-0 items-baseline gap-1.5 lg:contents">
            <p className="tnum shrink-0 truncate text-[12px] font-semibold text-ink-2">
              {formatDates(proposal.date, proposal.endDate)}
            </p>
            <span className="shrink-0 text-ink-4 lg:hidden">·</span>
            <p className="min-w-0 truncate text-[12px] font-semibold text-ink-2">
              {proposal.location}
            </p>
          </div>

          <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 lg:mt-0 lg:contents">
            <p className="tnum text-[12px] font-medium text-ink-2">
              {proposal.codesNeeded.toLocaleString()} codes
            </p>

            <div className="flex min-w-0">
              <Badge tone={track.tone}>{track.label}</Badge>
            </div>

            {/* Where a proposal stands, on every row — in the "All" slice the
                filter tab no longer says it for you. */}
            <div className="flex min-w-0 items-center gap-1.5">
              <Badge tone={status.tone}>{status.label}</Badge>
              {open && !proposal.deckReadAt && (
                <span
                  title="Deck not opened yet"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn"
                />
              )}
            </div>
          </div>
        </div>

        {/* On a phone these sit over the title line instead of holding a
            column open down the whole row, which was squeezing the venue
            out of the line below. At lg they are columns again. */}
        <div className="absolute right-4 top-2 z-20 flex items-center gap-2 lg:contents">
        <span
          className={cn(
            "tnum w-9 shrink-0 text-right text-[11.5px] font-medium",
            overdue ? "text-warn" : "text-ink-4"
          )}
        >
          {waiting}d
        </span>

        {/* A clear fast-track row should not need the drawer at all. */}
        <div className="flex w-[58px] shrink-0 justify-end gap-1">
          {proposal.status === "new" && (
            <div className="pointer-events-auto flex gap-1 transition-opacity focus-within:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
              <button
                onClick={() => onDecide(true)}
                title={`Approve ${proposal.eventName}`}
                aria-label={`Approve ${proposal.eventName}`}
                className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface text-ink-3 transition-colors hover:border-brand hover:bg-brand hover:text-white"
              >
                <Icon name="check" size={14} />
              </button>
              <button
                onClick={() => onDecide(false)}
                title={`Decline ${proposal.eventName}`}
                aria-label={`Decline ${proposal.eventName}`}
                className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface text-ink-3 transition-colors hover:border-danger-line hover:text-danger"
              >
                <Icon name="x" size={14} />
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
