import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { meritValue } from "../lib/valuation";
import { inReview, staffStatus } from "../lib/status";
import { formatDates } from "../lib/dates";
import { daysWaiting, proposalRef } from "../lib/partner";
import { usd } from "../lib/promo";
import type { Proposal } from "../types/proposal";
import ProposalDetail from "../components/ProposalDetail";
import StaffNav, { type StaffSection } from "../components/StaffNav";
import StaffOverview from "../components/StaffOverview";
import StaffApprovals from "../components/StaffApprovals";
import StaffAgreements from "../components/StaffAgreements";
import StaffBudget from "../components/StaffBudget";
import StaffScoring from "../components/StaffScoring";
import StaffMessages from "../components/StaffMessages";
import Icon from "../components/Icon";
import { Badge, Card, Drawer } from "../components/ui";
import { cn } from "../lib/cn";

export default function StaffPage() {
  const { proposals } = useProposals();
  const [section, setSection] = useState<StaffSection>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [agreementId, setAgreementId] = useState<string | null>(null);

  const count = (fn: (p: Proposal) => boolean) => proposals.filter(fn).length;

  function openProposal(id: string) {
    setSelectedId(id);
    setSection("proposals");
  }

  function openThread(id: string) {
    setThreadId(id);
    setSection("messages");
  }

  function openAgreement(id: string) {
    setAgreementId(id);
    setSection("agreements");
  }

  return (
    <div className="flex h-full flex-col sm:flex-row">
      <StaffNav
        section={section}
        onChange={setSection}
        counts={{
          proposals: count((p) => inReview(p.status)),
          approvals: count((p) => p.status === "pending_approval"),
          agreements: count((p) => p.status === "approved"),
        }}
      />

      <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6">
          {section === "overview" && (
            <StaffOverview onOpenProposal={openProposal} onOpenSection={setSection} />
          )}

          {section === "proposals" && (
            <ProposalsSection
              selectedId={selectedId}
              onSelect={setSelectedId}
              onOpenChat={openThread}
              onOpenSection={(s) => {
                if (s === "agreements" && selectedId) openAgreement(selectedId);
                else setSection(s);
              }}
            />
          )}

          {section === "approvals" && (
            <StaffApprovals onOpenProposal={openProposal} onOpenAgreement={openAgreement} />
          )}

          {section === "agreements" && (
            <StaffAgreements selectedId={agreementId} onSelect={setAgreementId} />
          )}

          {section === "messages" && (
            <StaffMessages threadId={threadId} onSelect={setThreadId} />
          )}

          {section === "budget" && <StaffBudget onOpenProposal={openProposal} />}
          {section === "model" && <StaffScoring />}
        </div>
      </main>
    </div>
  );
}

/* ----------------------------------------------------------- Proposals */

/** The slices a reviewer works in: the open queue first, history after. */
type Filter = "review" | "offer" | "approval" | "agreement" | "signed" | "declined" | "all";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "review", label: "To review" },
  { id: "offer", label: "Offer sent" },
  { id: "approval", label: "Awaiting approval" },
  { id: "agreement", label: "Agreement" },
  { id: "signed", label: "Signed" },
  { id: "declined", label: "Declined" },
  { id: "all", label: "All" },
];

function matches(p: Proposal, f: Filter): boolean {
  switch (f) {
    case "all":
      return true;
    case "review":
      return inReview(p.status);
    case "offer":
      return p.status === "offer_sent";
    case "approval":
      return p.status === "offer_accepted" || p.status === "pending_approval";
    case "agreement":
      return p.status === "approved" || p.status === "agreement_sent";
    case "signed":
      return p.status === "signed";
    case "declined":
      return p.status === "declined";
  }
}

type Sort = "waiting" | "value";

/**
 * The queue owns the full width; reviewing one proposal happens in a drawer
 * over it. Only one of the two ever asks for the reviewer's attention.
 */
function ProposalsSection({
  selectedId,
  onSelect,
  onOpenChat,
  onOpenSection,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenChat: (proposalId: string) => void;
  onOpenSection: (section: StaffSection) => void;
}) {
  const { proposals, scoring, pastDeals } = useProposals();
  const [filter, setFilter] = useState<Filter>("review");
  const [sort, setSort] = useState<Sort>("waiting");
  const [query, setQuery] = useState("");
  const [done, setDone] = useState<{ name: string; outcome: "sent" | "declined" } | null>(null);

  // Value is a working estimate for open proposals and the agreed figure
  // once an offer has gone out.
  const valueOf = (p: Proposal) =>
    p.offer?.value ?? meritValue(p, pastDeals, scoring).mid;

  const sorted = [...proposals].sort((a, b) =>
    sort === "waiting" ? a.submittedAt - b.submittedAt : valueOf(b) - valueOf(a)
  );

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
  const index = list.findIndex((p) => p.id === selectedId);

  /** After an offer or a decline, hand the reviewer the next one waiting. */
  function advance(decided: Proposal, outcome: "sent" | "declined") {
    setDone({ name: decided.eventName, outcome });
    const next = sorted.find((p) => inReview(p.status) && p.id !== decided.id);
    onSelect(next?.id ?? null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">Proposals</h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            {proposals.length} submitted ·{" "}
            {sort === "waiting" ? "waiting longest first" : "highest estimated value first"}
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Sort proposals"
          className="flex items-center gap-1 rounded-xl bg-muted-soft p-1 text-[12px] font-semibold"
        >
          {(
            [
              { id: "waiting", label: "Waiting longest" },
              { id: "value", label: "Est. value" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={sort === s.id}
              onClick={() => setSort(s.id)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 transition-colors",
                sort === s.id ? "bg-surface text-ink shadow-soft" : "text-ink-3 hover:text-ink"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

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

      {done && !selected && <DecisionNote done={done} onDismiss={() => setDone(null)} />}

      {list.length === 0 ? (
        <Card className="p-8 text-center">
          <Icon name="check-circle" size={22} className="mx-auto text-brand" />
          <p className="mt-2 text-[13px] font-semibold text-ink-2">Nothing here</p>
          <p className="mt-0.5 text-[11.5px] text-ink-4">No proposals in this view.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden items-center gap-3 border-b border-line bg-canvas px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink-4 lg:flex">
            <div className={cn("grid min-w-0 flex-1 items-center gap-3", GRID)}>
              <span>Event</span>
              <span>Date</span>
              <span>Location</span>
              <span>Guests</span>
              <button
                onClick={() => setSort(sort === "value" ? "waiting" : "value")}
                className="flex items-center gap-1 text-left uppercase hover:text-ink-2"
              >
                Est. value
                {sort === "value" && <Icon name="chevron-down" size={11} />}
              </button>
              <span>Status</span>
            </div>
            <button
              onClick={() => setSort("waiting")}
              className="flex w-10 shrink-0 items-center justify-end gap-0.5 uppercase hover:text-ink-2"
            >
              {sort === "waiting" && <Icon name="chevron-down" size={11} />}
              Wait
            </button>
          </div>

          <div className="divide-y divide-line">
            {list.map((p) => (
              <QueueRow
                key={p.id}
                proposal={p}
                value={valueOf(p)}
                active={p.id === selectedId}
                onSelect={onSelect}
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
            onOpenSection={onOpenSection}
            onDecided={(outcome) => advance(selected, outcome)}
          />
        )}
      </Drawer>
    </div>
  );
}

const GRID =
  "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,0.95fr)_minmax(0,1.2fr)_72px_88px_minmax(0,1.1fr)]";

/* -------------------------------------------------------- DecisionNote */

function DecisionNote({
  done,
  onDismiss,
}: {
  done: { name: string; outcome: "sent" | "declined" };
  onDismiss: () => void;
}) {
  return (
    <div className="animate-rise flex items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-soft">
      <Icon
        name={done.outcome === "sent" ? "send" : "x"}
        size={16}
        className="shrink-0 text-ink-3"
      />
      <p className="min-w-0 flex-1 text-[12.5px] text-ink-2">
        <span className="font-semibold">{done.name}</span>{" "}
        {done.outcome === "sent" ? "— offer sent to the organizer" : "declined"}
      </p>
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 rounded-full p-1 text-ink-4 hover:bg-muted-soft"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------ QueueRow */

/** One proposal on one line: who, when, where, size, value, stage, age. */
function QueueRow({
  proposal,
  value,
  active,
  onSelect,
}: {
  proposal: Proposal;
  value: number;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const status = staffStatus[proposal.status];
  const waiting = daysWaiting(proposal);
  const open = inReview(proposal.status);
  const overdue = waiting >= 7 && open;
  const reading = open && !proposal.scores;

  return (
    <button
      onClick={() => onSelect(proposal.id)}
      aria-label={`Review ${proposal.eventName}`}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors lg:items-center",
        active ? "bg-brand-soft/60" : "hover:bg-muted-soft/50"
      )}
    >
      <div className={cn("grid min-w-0 flex-1 gap-0.5 lg:items-center lg:gap-3", GRID)}>
        <div className="min-w-0 pr-10 lg:pr-0">
          <p className="truncate text-[13.5px] font-semibold leading-snug text-ink">
            {proposal.eventName}
          </p>
          <p className="truncate text-[11.5px] text-ink-3">{proposal.contactEmail}</p>
        </div>

        <div className="flex min-w-0 items-baseline gap-1.5 lg:contents">
          <p className="tnum shrink-0 truncate text-[12px] font-semibold text-ink-2">
            {formatDates(proposal.date, proposal.endDate)}
          </p>
          <span className="shrink-0 text-ink-4 lg:hidden">·</span>
          <p className="min-w-0 truncate text-[12px] font-semibold text-ink-2">
            {proposal.location}
          </p>
        </div>

        <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 lg:mt-0 lg:contents">
          <p className="tnum text-[12px] text-ink-2">
            {proposal.audienceSize.toLocaleString()}
            <span className="text-ink-4 lg:hidden"> guests</span>
          </p>
          <p className="tnum text-[12.5px] font-semibold text-ink">
            {reading ? (
              <span
                title="The AI is still reading this proposal"
                className="inline-block h-2 w-2 animate-pulse rounded-full bg-info"
              />
            ) : (
              <>
                {usd(value)}
                {!proposal.offer && <span className="ml-0.5 text-[10.5px] font-normal text-ink-4">est.</span>}
              </>
            )}
          </p>
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge tone={status.tone}>{status.label}</Badge>
            {open && !proposal.deckReadAt && (
              <span title="Deck not opened yet" className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
            )}
          </div>
        </div>
      </div>

      <span
        className={cn(
          "tnum w-10 shrink-0 text-right text-[11.5px] font-medium",
          overdue ? "text-warn" : "text-ink-4"
        )}
      >
        {waiting}d
      </span>
    </button>
  );
}
