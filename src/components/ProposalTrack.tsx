import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { organizerStatus, trackProgress, trackStages } from "../lib/status";
import type { TrackProgress } from "../lib/status";
import type { Proposal, ProposalStatus } from "../types/proposal";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState, ScreenHeader } from "./ui";
import { cn } from "../lib/cn";
import { formatDates } from "../lib/dates";

interface Props {
  onOpenProposal: (id: string) => void;
  onSubmit: () => void;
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

export default function ProposalTrack({ onOpenProposal, onSubmit }: Props) {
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

      {/* Filters earn their space only once the list is long enough to search.
          With one or two applications they just repeat the header. */}
      {mine.length > 2 && (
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
      )}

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
            onOpen={() => onOpenProposal(p.id)}
          />
          ))
        )}
      </div>
    </div>
  );
}

function ApplicationCard({
  proposal: p,
  onOpen,
}: {
  proposal: Proposal;
  onOpen: () => void;
}) {
  const s = organizerStatus[p.status];
  const progress = trackProgress(p.status, !!p.promo);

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
        </p>

        <Timeline status={p.status} progress={progress} />

        {/* Once the codes are out, the band below is the news. */}
        {!p.promo && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-ink-2">
            <span className="min-w-0 flex-1 truncate">{progress.caption}</span>
            <Icon name="arrow-right" size={13} className="shrink-0 text-ink-4" />
          </p>
        )}
      </button>

      {/* Codes are in hand: the one thing left to act on. */}
      {p.promo && (
        <button
          onClick={onOpen}
          aria-label={`View the promo code for ${p.eventName}`}
          className="flex w-full items-center gap-2.5 border-t border-brand-line bg-brand-soft px-3.5 py-2.5 text-left transition-colors hover:bg-brand-soft/70"
        >
          <Icon name="ticket" size={15} className="shrink-0 text-brand-dark" />
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold text-ink">
              Your codes are ready
            </span>
            <span className="tnum block text-[11px] text-ink-2">
              {p.promo.code} · {p.promo.redeemed} of {p.promo.quantity} used
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-brand-dark">
            View
            <Icon name="arrow-right" size={13} />
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * The four stages, named and in order, so the organizer can see the whole
 * journey and where they are in it — not just how far along a bar has run.
 */
function Timeline({
  status,
  progress,
}: {
  status: ProposalStatus;
  progress: TrackProgress;
}) {
  const stages = trackStages(status);
  const done = (i: number) => i < progress.reached;
  /** The furthest stage reached: where the application sits right now. */
  const current = progress.reached - 1;

  return (
    <div className="mt-3 grid grid-cols-4">
      {stages.map((stage, i) => (
        <div key={stage} className="flex flex-col items-center gap-1.5">
          <div className="flex w-full items-center">
            <Rail on={done(i)} closed={progress.closed} hidden={i === 0} />
            <span
              className={cn(
                "z-0 shrink-0 rounded-full transition-colors",
                i === current ? "h-2.5 w-2.5" : "h-2 w-2",
                done(i)
                  ? progress.closed
                    ? "bg-ink-4"
                    : "bg-brand"
                  : "bg-muted-soft",
                i === current && !progress.closed && "ring-4 ring-brand-soft"
              )}
            />
            <Rail
              on={done(i + 1)}
              closed={progress.closed}
              hidden={i === stages.length - 1}
            />
          </div>
          <p
            className={cn(
              "text-center text-[9.5px] leading-tight",
              i === current
                ? "font-semibold text-ink-2"
                : done(i)
                  ? "text-ink-3"
                  : "text-ink-4"
            )}
          >
            {stage}
          </p>
        </div>
      ))}
    </div>
  );
}

/** The line between two stage dots. */
function Rail({
  on,
  closed,
  hidden,
}: {
  on: boolean;
  closed: boolean;
  hidden: boolean;
}) {
  return (
    <span
      className={cn(
        "h-0.5 flex-1",
        hidden ? "bg-transparent" : on ? (closed ? "bg-ink-4" : "bg-brand") : "bg-muted-soft"
      )}
    />
  );
}
