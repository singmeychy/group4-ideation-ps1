import { useEffect, useRef, useState } from "react";
import { useProposals } from "@/store/proposalStore";
import { inReview, queueStage, staffStatus, type QueueStage } from "@/shared/domain/status";
import { countdown, daysUntil, eventOver, formatDates } from "@/shared/format/dates";
import { proposalRef } from "@/shared/domain/partner";
import type { OfferTerms, Proposal } from "@/types/proposal";
import ProposalDetail from "@/features/proposals/ProposalDetail";
import StaffNav, { Notifications } from "@/features/staff/StaffNav";
import { sectionLabel, type StaffSection } from "@/features/staff/staffSections";
import StaffOverview from "@/features/staff/StaffOverview";
import StaffApprovals from "@/features/agreements/StaffApprovals";
import StaffAgreements from "@/features/agreements/StaffAgreements";
import StaffCalculator from "@/features/scoring/StaffCalculator";
import StaffMessages from "@/features/messages/StaffMessages";
import StaffTeam from "@/features/staff/StaffTeam";
import Icon from "@/shared/ui/Icon";
import { Badge, Card, Drawer, LoadingCard } from "@/shared/ui/ui";
import type { Account } from "@/features/auth/account";
import { cn } from "@/shared/ui/cn";

export default function StaffPage({
  account,
  onSignOut,
}: {
  account: Account;
  onSignOut: () => void;
}) {
  const { proposals, loadState } = useProposals();
  const isSuperAdmin = account.staffRole === "super_admin";
  const [section, setSection] = useState<StaffSection>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [agreementId, setAgreementId] = useState<string | null>(null);
  const [calcId, setCalcId] = useState<string | null>(null);
  // Offers as set in the Offer builder, by proposal — what "Send offer" sends.
  const [drafts, setDrafts] = useState<Record<string, OfferTerms>>({});

  const setDraft = (id: string, terms: OfferTerms | undefined) =>
    setDrafts((d) => {
      const next = { ...d };
      if (terms) next[id] = terms;
      else delete next[id];
      return next;
    });

  const count = (fn: (p: Proposal) => boolean) => proposals.filter(fn).length;

  function signOut() {
    setSection("overview");
    setSelectedId(null);
    setThreadId(null);
    setAgreementId(null);
    setCalcId(null);
    setDrafts({});
    onSignOut();
  }

  function openProposal(id: string) {
    setSelectedId(id);
    setSection("proposals");
  }

  function openThread(id: string) {
    setThreadId(id);
    setSection("messages");
  }

  function openCalculator(id: string) {
    setCalcId(id);
    setSection("calculator");
  }

  function openAgreement(id: string) {
    setAgreementId(id);
    setSection("agreements");
  }

  return (
    <div className="flex h-full flex-col sm:flex-row">
      <StaffNav
        account={account}
        onSignOut={signOut}
        section={section}
        onChange={(s) => {
          // The sidebar always opens Offers on its list.
          if (s === "calculator") setCalcId(null);
          setSection(s);
        }}
        counts={{
          proposals: count((p) => inReview(p.status)),
          approvals: count((p) => p.status === "pending_approval" || p.status === "offer_accepted"),
          agreements: count((p) => p.status === "approved"),
        }}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/*
          The console's one header: what you are looking at on the left, what
          is waiting on you on the right. The sections used to each print
          their own title into the page; one bar says it for all of them, and
          gives the bell somewhere to live that does not belong to any single
          section.
        */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6">
          <h1 className="min-w-0 truncate text-[15px] font-semibold text-ink">
            {sectionLabel(section)}
          </h1>
          <Notifications onGo={setSection} />
        </header>

        <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
          <div className="@container mx-auto max-w-[1600px] px-4 py-4 sm:px-6">
            {loadState !== "ready" ? (
              <LoadingCard failed={loadState === "failed"} />
            ) : (
              <>
                {section === "overview" && (
                  <StaffOverview onOpenProposal={openProposal} onOpenSection={setSection} />
                )}

                {section === "proposals" && (
                  <ProposalsSection
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onOpenChat={openThread}
                    drafts={drafts}
                    onDraft={setDraft}
                    onOpenCalculator={openCalculator}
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

                {section === "calculator" && (
                  <StaffCalculator
                    pickedId={calcId}
                    onPick={setCalcId}
                    drafts={drafts}
                    onDraft={setDraft}
                    onOpenProposal={openProposal}
                  />
                )}

                {section === "team" && isSuperAdmin && (
                  <StaffTeam currentEmail={account.email} />
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Proposals */

/** The slices a reviewer works in: the open queue first, history after. */
type Filter = QueueStage | "all";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "review", label: "In review" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
];

const matches = (p: Proposal, f: Filter) => f === "all" || queueStage(p.status) === f;

type Sort = "soonest" | "latest" | "az" | "za" | "newest" | "waiting";

const SORTS: { id: Sort; label: string }[] = [
  { id: "soonest", label: "Event date, soonest" },
  { id: "latest", label: "Event date, latest" },
  { id: "az", label: "Name A–Z" },
  { id: "za", label: "Name Z–A" },
  { id: "newest", label: "Newest submitted" },
  { id: "waiting", label: "Waiting longest" },
];

/**
 * The queue owns the full width; reviewing one proposal happens in a drawer
 * over it. Only one of the two ever asks for the reviewer's attention.
 */
function ProposalsSection({
  selectedId,
  onSelect,
  onOpenChat,
  drafts,
  onDraft,
  onOpenCalculator,
  onOpenSection,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenChat: (proposalId: string) => void;
  drafts: Record<string, OfferTerms>;
  onDraft: (proposalId: string, terms: OfferTerms | undefined) => void;
  onOpenCalculator: (proposalId: string) => void;
  onOpenSection: (section: StaffSection) => void;
}) {
  const { proposals } = useProposals();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("soonest");
  const [query, setQuery] = useState("");
  const [done, setDone] = useState<{ name: string; outcome: "sent" | "declined" } | null>(null);

  // Soonest: upcoming events by start date, finished ones after them.
  const soon = (p: Proposal) =>
    eventOver(p.date, p.endDate) ? 1e6 - daysUntil(p.date) : daysUntil(p.date);
  const byName = (a: Proposal, b: Proposal) => a.eventName.localeCompare(b.eventName);
  const sorted = [...proposals].sort((a, b) => {
    switch (sort) {
      case "soonest":
        return soon(a) - soon(b);
      case "latest":
        return b.date.localeCompare(a.date);
      case "az":
        return byName(a, b);
      case "za":
        return byName(b, a);
      case "newest":
        return b.submittedAt - a.submittedAt;
      case "waiting":
        return a.submittedAt - b.submittedAt;
    }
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
  const index = list.findIndex((p) => p.id === selectedId);

  /** After an offer or a decline, hand the reviewer the next one waiting. */
  function advance(decided: Proposal, outcome: "sent" | "declined") {
    setDone({ name: decided.eventName, outcome });
    const next = sorted.find((p) => inReview(p.status) && p.id !== decided.id);
    onSelect(next?.id ?? null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-stretch gap-2">
      <label className="relative block min-w-0 flex-1">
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
        <SortMenu value={sort} onChange={setSort} />
      </div>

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
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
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
          <p className="mt-2 text-[13px] font-medium text-ink-2">Nothing here</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden items-center gap-3 border-b border-line bg-canvas px-4 py-1.5 text-[11px] font-medium text-ink-4 lg:flex">
            <div className={cn("grid min-w-0 flex-1 items-center gap-3", GRID)}>
              <span>Event</span>
              <span>Status</span>
              <button
                onClick={() => setSort("soonest")}
                className="flex items-center gap-1 text-left hover:text-ink-2"
              >
                Starts in
                {sort === "soonest" && <Icon name="chevron-down" size={11} />}
              </button>
            </div>
          </div>

          <div className="divide-y divide-line">
            {list.map((p) => (
              <QueueRow
                key={p.id}
                proposal={p}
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
            <span className="tnum text-[13px] font-medium text-ink-2">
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
            draft={drafts[selected.id]}
            onDraft={(terms) => onDraft(selected.id, terms)}
            onOpenCalculator={() => onOpenCalculator(selected.id)}
            onOpenSection={onOpenSection}
            onDecided={(outcome) => advance(selected, outcome)}
          />
        )}
      </Drawer>
    </div>
  );
}

const GRID = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]";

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
      <p className="min-w-0 flex-1 text-[13px] text-ink-2">
        <span className="font-medium">{done.name}</span>{" "}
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

/** One proposal on one line: the event, where it stands, and how soon it is. */
function QueueRow({
  proposal,
  active,
  onSelect,
}: {
  proposal: Proposal;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const stage = staffStatus[proposal.status];
  const when = countdown(proposal.date, proposal.endDate);

  return (
    <button
      onClick={() => onSelect(proposal.id)}
      aria-label={`Review ${proposal.eventName}`}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
        active ? "bg-brand-soft/60" : "hover:bg-muted-soft/50"
      )}
    >
      <div className={cn("grid min-w-0 flex-1 gap-1.5 lg:items-center lg:gap-3", GRID)}>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium leading-snug text-ink">
            {proposal.eventName}
          </p>
          <p className="truncate text-[12px] text-ink-3">
            {proposal.contactEmail}
          </p>
        </div>

        <div className="min-w-0">
          <Badge tone={stage.tone}>{stage.label}</Badge>
        </div>

        <div className="min-w-0">
          <p
            className={cn(
              "tnum text-[13px] font-medium",
              when.tone === "soon" ? "text-warn" : when.tone === "past" ? "text-ink-4" : "text-ink"
            )}
          >
            {when.label}
          </p>
          <p className="tnum truncate text-[12px] text-ink-4">
            {formatDates(proposal.date, proposal.endDate)}
          </p>
        </div>
      </div>
    </button>
  );
}

/* ------------------------------------------------------------ SortMenu */

function SortMenu({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // A click anywhere else closes it, like a native menu.
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={box} className="relative flex shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-flex items-center gap-2 rounded-xl border bg-surface px-3.5 text-[13px] font-medium transition-colors",
          open ? "border-brand text-ink" : "border-line text-ink-2 hover:border-ink-4"
        )}
      >
        <Icon name="filter" size={16} className="text-ink-3" />
        Sort
      </button>
      {open && (
        <div
          role="menu"
          className="animate-rise absolute right-0 top-full z-20 mt-1.5 w-56 rounded-xl border border-line bg-surface p-1 shadow-float"
        >
          {SORTS.map((s) => (
            <button
              key={s.id}
              role="menuitemradio"
              aria-checked={value === s.id}
              onClick={() => {
                onChange(s.id);
                setOpen(false);
              }}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] text-ink-2 transition-colors hover:bg-canvas"
            >
              <span className="min-w-0 flex-1">{s.label}</span>
              {value === s.id && <Icon name="check" size={15} className="text-brand-dark" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
