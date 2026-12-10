import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { ORGANIZER_STAGES, organizerProgress, organizerStatus } from "../lib/status";
import type { StageProgress } from "../lib/status";
import type { Proposal } from "../types/proposal";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState } from "./ui";
import { cn } from "../lib/cn";
import { formatDates } from "../lib/dates";

interface Props {
  onOpenProposal: (id: string) => void;
  onNew: () => void;
}

type Filter = "all" | "open" | "done";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "In progress" },
  { id: "done", label: "Closed" },
];

/** Closed = signed or declined. Everything else, waiting on you or not, is in progress. */
function matches(p: Proposal, f: Filter): boolean {
  const closed = p.status === "signed" || p.status === "declined";
  if (f === "all") return true;
  return f === "done" ? closed : !closed;
}

/** My proposals: each application, where it stands, and what is next. */
export default function ProposalTrack({ onOpenProposal, onNew }: Props) {
  const { proposals } = useProposals();
  const [filter, setFilter] = useState<Filter>("all");

  const mine = proposals.filter((p) => p.isMine);
  const shown = mine.filter((p) => matches(p, filter));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">My proposals</h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            {mine.length} proposal{mine.length === 1 ? "" : "s"} sent to Grab
          </p>
        </div>
        <Button size="sm" icon="clipboard" onClick={onNew}>
          New proposal
        </Button>
      </div>

      {mine.length === 0 ? (
        <Card>
          <EmptyState icon="clipboard" title="No proposals yet">
            Submit one and you can follow every stage here — review, offer, agreement.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {filters.map((f) => {
              const n = mine.filter((p) => matches(p, f.id)).length;
              const active = f.id === filter;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    active
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-ink-2 hover:border-ink-4"
                  )}
                >
                  {f.label}
                  <span className={cn("tnum text-[11px]", active ? "text-white/80" : "text-ink-4")}>
                    {n}
                  </span>
                </button>
              );
            })}
          </div>

          {shown.length === 0 ? (
            <p className="py-10 text-center text-[12.5px] text-ink-4">Nothing in this list.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {shown.map((p) => (
                <ApplicationCard key={p.id} proposal={p} onOpen={() => onOpenProposal(p.id)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ApplicationCard({ proposal: p, onOpen }: { proposal: Proposal; onOpen: () => void }) {
  const s = organizerStatus[p.status];
  const progress = organizerProgress(p.status);

  return (
    <button
      onClick={onOpen}
      aria-label={`Open ${p.eventName}`}
      className={cn(
        "w-full rounded-card border bg-surface p-4 text-left shadow-soft transition-colors",
        progress.action ? "border-warn-line hover:border-warn" : "border-line hover:border-brand-line"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[14px] font-semibold leading-snug text-ink">{p.eventName}</p>
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-ink-3">
        <Icon name="calendar" size={12} />
        {formatDates(p.date, p.endDate)}
        <span className="text-ink-4">·</span>
        <span className="truncate">{p.location}</span>
      </p>

      <Timeline progress={progress} />

      <p
        className={cn(
          "mt-3 flex items-center gap-1.5 text-[12px]",
          progress.action ? "font-semibold text-warn" : "text-ink-2"
        )}
      >
        <span className="min-w-0 flex-1 truncate">{progress.caption}</span>
        <Icon name="arrow-right" size={13} className="shrink-0 text-ink-4" />
      </p>
    </button>
  );
}

/**
 * The six stages the organizer can see, named and in order. Grab's internal
 * approval sits inside "Finalising" and never shows as a step of its own.
 */
export function Timeline({ progress }: { progress: StageProgress }) {
  const current = progress.reached - 1;
  const done = (i: number) => i < progress.reached;

  return (
    <div className="mt-3 grid grid-cols-6">
      {ORGANIZER_STAGES.map((stage, i) => (
        <div key={stage} className="flex flex-col items-center gap-1.5">
          {/* Fixed height: the current dot is bigger, and without this its
              row would sit a pixel lower and dent the line. */}
          <div className="flex h-2.5 w-full items-center">
            <Rail on={done(i)} closed={progress.closed} hidden={i === 0} />
            <span
              className={cn(
                "shrink-0 rounded-full transition-colors",
                i === current ? "h-2.5 w-2.5" : "h-2 w-2",
                done(i) ? (progress.closed ? "bg-ink-4" : "bg-brand") : "bg-muted-soft",
                i === current && !progress.closed && "ring-4 ring-brand-soft"
              )}
            />
            <Rail on={done(i + 1)} closed={progress.closed} hidden={i === ORGANIZER_STAGES.length - 1} />
          </div>
          <p
            className={cn(
              "text-center text-[10px] leading-tight",
              i === current ? "font-semibold text-ink-2" : done(i) ? "text-ink-3" : "text-ink-4"
            )}
          >
            {stage}
          </p>
        </div>
      ))}
    </div>
  );
}

function Rail({ on, closed, hidden }: { on: boolean; closed: boolean; hidden: boolean }) {
  return (
    <span
      className={cn(
        "h-0.5 flex-1",
        hidden ? "bg-transparent" : on ? (closed ? "bg-ink-4" : "bg-brand") : "bg-muted-soft"
      )}
    />
  );
}
