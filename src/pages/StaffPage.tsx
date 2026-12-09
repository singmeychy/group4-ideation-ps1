import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { totalScore } from "../lib/score";
import { staffStatus } from "../lib/status";
import { formatDates } from "../lib/dates";
import {
  TRACKS,
  daysWaiting,
  proposalRef,
  reviewTrack,
} from "../lib/partner";
import type { Proposal } from "../types/proposal";
import ProposalDetail from "../components/ProposalDetail";
import StaffNav, { type StaffSection } from "../components/StaffNav";
import StaffOverview from "../components/StaffOverview";
import StaffPromos from "../components/StaffPromos";
import StaffScoring from "../components/StaffScoring";
import StaffMessages from "../components/StaffMessages";
import { useThreads } from "../lib/threads";
import Icon from "../components/Icon";
import { Badge, Card, Meter } from "../components/ui";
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
        <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
          {section === "overview" && <StaffOverview onOpenProposal={openProposal} />}

          {section === "proposals" && (
            <ProposalsSection
              selectedId={selectedId}
              onSelect={setSelectedId}
              onOpenChat={openThread}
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

function ProposalsSection({
  selectedId,
  onSelect,
  onOpenChat,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenChat: (proposalId: string) => void;
}) {
  const { proposals } = useProposals();
  const [filter, setFilter] = useState<Filter>("pending");
  const [query, setQuery] = useState("");
  const [done, setDone] = useState<{ name: string; approved: boolean } | null>(null);

  // Unscored proposals (just submitted) float to the top, then highest fit.
  const sorted = [...proposals].sort((a, b) => {
    const sa = a.scores ? totalScore(a.scores) : 101;
    const sb = b.scores ? totalScore(b.scores) : 101;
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

  /**
   * After a decision, land on the next proposal still waiting instead of
   * sending the reviewer back to the list to find it.
   */
  function advance(decided: Proposal, approved: boolean) {
    setDone({ name: decided.eventName, approved });
    const next = sorted.find((p) => p.status === "new" && p.id !== decided.id);
    onSelect(next?.id ?? null);
  }

  return (
    <div className="space-y-4">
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
          className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
        />
      </label>

      {/* Filters stay visible on the detail view too, so switching slice is
          one tap from anywhere. */}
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

      {/* Confirms the decision just made, since the proposal leaves the
          list the moment it is decided. */}
      {done && (
        <div className="animate-rise flex items-center gap-2 rounded-card border border-brand-line bg-brand-soft px-3.5 py-2.5">
          <Icon
            name={done.approved ? "check-circle" : "x"}
            size={16}
            className="shrink-0 text-brand-dark"
          />
          <p className="min-w-0 flex-1 text-[12.5px] text-ink-2">
            <span className="font-semibold">{done.name}</span>{" "}
            {done.approved ? "approved" : "declined"}
            {selectedId ? " · next one below" : " · queue is clear"}
          </p>
          <button
            onClick={() => setDone(null)}
            aria-label="Dismiss"
            className="shrink-0 rounded-full p-1 text-ink-4 hover:bg-white/60"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      <div className="grid min-w-0 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className={cn("min-w-0 space-y-2.5", selectedId && "hidden xl:block")}>
          {list.length === 0 ? (
            <Card className="p-6 text-center">
              <Icon name="check-circle" size={22} className="mx-auto text-brand" />
              <p className="mt-2 text-[13px] font-semibold text-ink-2">Nothing here</p>
              <p className="mt-0.5 text-[11.5px] text-ink-4">
                No proposals in this view.
              </p>
            </Card>
          ) : (
            list.map((p) => (
              <QueueCard
                key={p.id}
                proposal={p}
                active={p.id === selectedId}
                onSelect={onSelect}
              />
            ))
          )}
        </div>

        <div className={cn("min-w-0", !selectedId && "hidden xl:block")}>
          {selectedId && (
            <button
              onClick={() => onSelect(null)}
              className="mb-3 flex items-center gap-1 text-[13px] font-semibold text-brand-dark xl:hidden"
            >
              <Icon name="arrow-left" size={15} />
              Back to queue
            </button>
          )}

          {selected ? (
            <ProposalDetail
              key={selected.id}
              proposal={selected}
              onOpenChat={() => onOpenChat(selected.id)}
              onDecided={(status) => advance(selected, status === "approved")}
            />
          ) : (
            <Card className="flex min-h-[320px] flex-col items-center justify-center border-dashed px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-muted-soft text-ink-4">
                <Icon name="clipboard" size={22} />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-2">
                Pick a proposal to review
              </p>
              <p className="mt-1 max-w-xs text-[12px] text-ink-4">
                Grab reads the submission, scores it on five criteria, and you
                approve, negotiate or decline.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- QueueCard */

/** A proposal at a glance: fit, lane, how long it has waited. */
function QueueCard({
  proposal,
  active,
  onSelect,
}: {
  proposal: Proposal;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const score = proposal.scores ? totalScore(proposal.scores) : null;
  const status = staffStatus[proposal.status];
  const track = TRACKS[reviewTrack(proposal)];
  const waiting = daysWaiting(proposal);

  return (
    <button
      onClick={() => onSelect(proposal.id)}
      className={cn(
        "w-full rounded-card border bg-surface p-3.5 text-left shadow-soft transition-colors",
        active ? "border-brand ring-1 ring-brand" : "border-line hover:border-brand-line"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-semibold leading-snug text-ink">
          {proposal.eventName}
        </p>
        <p className="tnum shrink-0 text-lg font-bold leading-none text-ink">
          {score ?? "—"}
        </p>
      </div>

      {/* Two events can share a name; they cannot share all of these. */}
      <p className="mt-1 truncate text-[11.5px] text-ink-3">
        {proposal.contactEmail}
      </p>
      <p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-ink-4">
        <Icon name="location" size={11} className="shrink-0" />
        <span className="truncate">{proposal.location}</span>
        <span>·</span>
        <span className="tnum shrink-0">{formatDates(proposal.date, proposal.endDate)}</span>
      </p>

      <Meter className="mt-2.5" value={score ?? 0} />
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone={track.tone}>{track.label}</Badge>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      {/* Reference, deck state and age — one quiet line, never wrapping. */}
      <div className="mt-2 flex items-center gap-2 text-[10.5px] font-medium">
        <span className="tnum text-ink-4">{proposalRef(proposal.id)}</span>
        <span className="text-line">|</span>
        <span
          className={cn(
            "flex items-center gap-1",
            proposal.deckReadAt ? "text-ink-4" : "text-warn"
          )}
        >
          <Icon name="paperclip" size={11} />
          {proposal.deckReadAt ? "deck read" : "deck unread"}
        </span>
        <span
          className={cn(
            "ml-auto",
            waiting >= 7 && proposal.status === "new" ? "text-warn" : "text-ink-4"
          )}
        >
          {waiting}d
        </span>
      </div>
    </button>
  );
}
