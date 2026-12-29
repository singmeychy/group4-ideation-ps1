import { useState } from "react";
import { useProposals } from "@/store/proposalStore";
import { ORGANIZER_STAGES, organizerProgress, organizerStatus } from "@/shared/domain/status";
import type { StageProgress } from "@/shared/domain/status";
import type { Proposal } from "@/types/proposal";
import Icon from "@/shared/ui/Icon";
import { Badge, Button, Card, EmptyState, LoadingCard } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";
import { formatDates } from "@/shared/format/dates";

interface Props {
  onOpenProposal: (id: string) => void;
  onNew: () => void;
}

type Filter = "all" | "open" | "approved" | "declined";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "In progress" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
];

/** Approved = signed, Declined = turned down. Everything else is in progress. */
function matches(p: Proposal, f: Filter): boolean {
  if (f === "all") return true;
  if (f === "approved") return p.status === "signed";
  if (f === "declined") return p.status === "declined";
  return p.status !== "signed" && p.status !== "declined";
}

/** My proposals: each application, where it stands, and what is next. */
export default function ProposalTrack({ onOpenProposal, onNew }: Props) {
  const { proposals, loadState } = useProposals();
  const [filter, setFilter] = useState<Filter>("all");

  const mine = proposals.filter((p) => p.isMine);
  const shown = mine.filter((p) => matches(p, filter));

  if (loadState !== "ready" && mine.length === 0)
    return <LoadingCard failed={loadState === "failed"} />;

  return (
    <div className="space-y-4">
      {mine.length === 0 ? (
        <Card>
          <EmptyState icon="clipboard" title="No proposals yet">
            Submit one and you can follow every stage here — review, offer, agreement.
          </EmptyState>
          <div className="px-6 pb-8">
            <Button block icon="clipboard" onClick={onNew}>
              Start a proposal
            </Button>
          </div>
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
                    "flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors",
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
            <p className="py-10 text-center text-[13px] text-ink-4">Nothing in this list.</p>
          ) : (
            <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-3">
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
        "w-full min-w-0 rounded-card border bg-surface p-4 text-left shadow-soft transition-colors",
        progress.action ? "border-warn-line hover:border-warn" : "border-line hover:border-brand-line"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[14px] font-medium leading-snug text-ink">{p.eventName}</p>
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-3">
        <Icon name="calendar" size={12} className="shrink-0" />
        <span className="whitespace-nowrap">{formatDates(p.date, p.endDate)}</span>
        <span className="text-ink-4">·</span>
        <span className="min-w-0 truncate">{p.location}</span>
      </p>

      <Timeline progress={progress} />

      <p
        className={cn(
          "mt-3 flex items-center gap-1.5 text-[12px]",
          progress.action ? "font-medium text-warn" : "text-ink-2"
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
    // Sized against the card it sits in, not the screen: the same card is
    // narrower inside the phone frame than on a 390px phone.
    <div className="@container mt-3">
      <div className="grid grid-cols-6">
        {ORGANIZER_STAGES.map((stage, i) => (
          <div key={stage} className="flex min-w-0 flex-col items-center gap-1.5">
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
            {/* Six labels need about 330px. Below that they would collide,
                so the narrow layout names the current stage instead. */}
            <p
              className={cn(
                "hidden px-0.5 text-center text-[10px] leading-tight tracking-tight @min-[19rem]:block @min-[25rem]:text-[11px] @min-[25rem]:tracking-normal",
                i === current ? "font-medium text-ink-2" : done(i) ? "text-ink-3" : "text-ink-4"
              )}
            >
              {stage}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-1.5 text-[11px] leading-tight text-ink-3 @min-[19rem]:hidden">
        <span className="font-medium text-ink-2">{ORGANIZER_STAGES[current]}</span>
        {" · "}
        Step {progress.reached} of {ORGANIZER_STAGES.length}
      </p>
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
