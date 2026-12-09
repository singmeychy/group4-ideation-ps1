import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { organizerStatus, trackProgress, trackStages } from "../lib/status";
import type { Proposal, ProposalStatus } from "../types/proposal";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState, ScreenHeader } from "./ui";
import { cn } from "../lib/cn";
import { formatDates } from "../lib/dates";

interface Props {
  onOpenProposal: (id: string) => void;
  onOpenChat: (id: string) => void;
  onSubmit: () => void;
  /** Proposals whose last message came from Grab and hasn't been read. */
  unreadIds: Set<string>;
}

type Filter = "all" | "open" | "approved" | "closed";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Review" },
  { id: "approved", label: "Approved" },
  { id: "closed", label: "Closed" },
];

const matches = (status: ProposalStatus, filter: Filter) =>
  filter === "all" ||
  (filter === "open" && (status === "new" || status === "negotiating")) ||
  (filter === "approved" && status === "approved") ||
  (filter === "closed" && status === "rejected");

export default function ProposalTrack({
  onOpenProposal,
  onOpenChat,
  onSubmit,
  unreadIds,
}: Props) {
  const { proposals } = useProposals();
  const [filter, setFilter] = useState<Filter>("all");

  const mine = proposals.filter((p) => p.isMine);
  const shown = mine.filter((p) => matches(p.status, filter));
  const count = (f: Filter) => mine.filter((p) => matches(p.status, f)).length;

  if (mine.length === 0) {
    return (
      <div className="flex min-h-full flex-col bg-canvas">
        <ScreenHeader title="Track applications" subtitle="Nothing submitted yet" />
        <div className="flex-1 px-4 py-4">
          <Card>
            <EmptyState icon="clipboard" title="No applications yet">
              Submit a proposal and you can follow every stage here — review,
              decision and promo codes.
            </EmptyState>
            <div className="px-4 pb-4">
              <Button block icon="clipboard" onClick={onSubmit}>
                Submit a proposal
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title="Track applications"
        subtitle={`${mine.length} proposal${mine.length === 1 ? "" : "s"}`}
      />

      {/* Filters */}
      <div className="no-scrollbar sticky top-[57px] z-10 flex gap-1.5 overflow-x-auto border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur">
        {filters.map((f) => {
          const n = count(f.id);
          const active = f.id === filter;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink-2 hover:border-ink-4"
              )}
            >
              {f.label}
              <span
                className={cn(
                  "tnum rounded-full px-1.5 text-[10px] font-semibold",
                  active ? "bg-white/20" : "bg-muted-soft text-ink-3"
                )}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 space-y-2.5 px-4 py-4">
        {shown.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-ink-4">
            Nothing in this list yet.
          </p>
        ) : (
          shown.map((p) => (
          <ApplicationCard
            key={p.id}
            proposal={p}
            unread={unreadIds.has(p.id)}
            onOpen={() => onOpenProposal(p.id)}
            onChat={() => onOpenChat(p.id)}
          />
          ))
        )}
      </div>
    </div>
  );
}

function ApplicationCard({
  proposal: p,
  unread,
  onOpen,
  onChat,
}: {
  proposal: Proposal;
  unread: boolean;
  onOpen: () => void;
  onChat: () => void;
}) {
  const { dispatch } = useProposals();
  const s = organizerStatus[p.status];
  const progress = trackProgress(p.status, !!p.promo);
  const approved = p.status === "approved";
  /** Approved, codes not claimed yet: the one thing to do, do it right here. */
  const canClaim = approved && !p.promo;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft transition-colors focus-within:border-brand-line hover:border-brand-line">
      {/* Tapping the body opens the full application */}
      <button
        onClick={onOpen}
        aria-label={`Open ${p.eventName}`}
        className="w-full p-3.5 text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-snug text-ink">{p.eventName}</p>
          <Badge tone={s.tone}>{s.label}</Badge>
        </div>

        <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
          <Icon name="calendar" size={12} />
          {formatDates(p.date, p.endDate)}
          <span className="text-ink-4">·</span>
          <Icon name="location" size={12} />
          <span className="truncate">{p.location}</span>
        </p>

        {/* Stage rail */}
        <div className="mt-3 flex gap-1">
          {trackStages.map((stage, i) => (
            <span
              key={stage}
              title={stage}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                i < progress.reached
                  ? progress.closed
                    ? "bg-ink-4"
                    : "bg-brand"
                  : "bg-muted-soft"
              )}
            />
          ))}
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-3">
          <span className="tnum font-semibold text-ink-2">
            Step {Math.min(progress.reached, trackStages.length)} of {trackStages.length}
          </span>
          <span className="text-ink-4">·</span>
          <span className="min-w-0 flex-1 truncate">{progress.caption}</span>
          <Icon name="arrow-right" size={13} className="shrink-0 text-ink-4" />
        </p>

        {/* Promo progress, once there is something to report */}
        {p.promo && (
          <p className="tnum mt-2 flex items-center gap-1.5 text-[11.5px] text-ink-2">
            <Icon name="ticket" size={13} className="text-brand" />
            {p.promo.redeemed} of {p.promo.quantity} codes used
          </p>
        )}
      </button>

      {/* Approved with nothing claimed yet — claim without leaving the list */}
      {canClaim && (
        <div className="border-t border-brand-line bg-brand-soft px-3.5 py-3">
          <p className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
            <Icon name="check-circle" size={13} className="text-brand-dark" />
            Approved — your promo codes are ready
          </p>
          <Button
            block
            icon="ticket"
            onClick={() => dispatch({ type: "claimPromo", id: p.id })}
          >
            Claim promo codes
          </Button>
        </div>
      )}

      {/* The card body opens the application; the chat needs its own way in */}
      <button
        onClick={onChat}
        className="flex w-full items-center justify-center gap-1.5 border-t border-line py-2.5 text-[12.5px] font-semibold text-brand-dark transition-colors hover:bg-brand-soft"
      >
        <Icon name="chat" size={13} />
        Chat with Grab
        {unread && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-brand"
            aria-label="New reply from Grab"
          />
        )}
      </button>
    </div>
  );
}
