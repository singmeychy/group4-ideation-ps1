import { useProposals } from "../context/proposalStore";
import { totalScore } from "../lib/score";
import type { ScoringConfig } from "../lib/scoring";
import { PARTNER_KINDS, TRACKS, daysWaiting, reviewTrack } from "../lib/partner";
import type { Proposal, ProposalStatus, ReviewTrack } from "../types/proposal";
import Icon, { type IconName } from "./Icon";
import { Badge, Card, Meter, SectionTitle } from "./ui";
import { cn } from "../lib/cn";

interface Props {
  onOpenProposal: (id: string) => void;
}

const pipeline: { status: ProposalStatus; label: string }[] = [
  { status: "new", label: "Needs review" },
  { status: "negotiating", label: "Negotiating" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Declined" },
];

export default function StaffOverview({ onOpenProposal }: Props) {
  const { proposals, scoring } = useProposals();

  const redeemed = proposals.reduce((n, p) => n + (p.promo?.redeemed ?? 0), 0);
  const reach = proposals
    .filter((p) => p.status === "approved")
    .reduce((n, p) => n + p.audienceSize, 0);

  const waitingNew = proposals.filter((p) => p.status === "new");
  const lanes: ReviewTrack[] = ["fast", "standard", "strategic"];
  const byLane = (lane: ReviewTrack) =>
    waitingNew
      .filter((p) => reviewTrack(p, scoring) === lane)
      .sort((a, b) => score(b, scoring) - score(a, scoring));

  const stats: { icon: IconName; label: string; value: string; note: string }[] = [
    {
      icon: "sparkle",
      label: "Fast track",
      value: String(byLane("fast").length),
      note: "small asks, decide today",
    },
    {
      icon: "clock",
      label: "Needs review",
      value: String(waitingNew.length),
      note: "waiting on a decision",
    },
    {
      icon: "users",
      label: "Guest reach",
      value: reach.toLocaleString(),
      note: "across approved events",
    },
    {
      icon: "car",
      label: "Codes redeemed",
      value: String(redeemed),
      note: "rides booked with a promo",
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Overview</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Every event proposal sent to Grab, scored and ready to action.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-4">
              <Icon name={s.icon} size={13} />
              {s.label}
            </p>
            <p className="tnum mt-1 text-2xl font-bold text-ink">{s.value}</p>
            <p className="mt-0.5 text-[11px] text-ink-4">{s.note}</p>
          </Card>
        ))}
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section>
          <SectionTitle hint={`${proposals.length} total`}>Pipeline</SectionTitle>
          <Card className="space-y-3 p-4">
            {pipeline.map((row) => {
              const n = proposals.filter((p) => p.status === row.status).length;
              const pct = proposals.length ? (n / proposals.length) * 100 : 0;
              return (
                <div key={row.status}>
                  <div className="mb-1 flex items-baseline justify-between text-[12px]">
                    <span className="text-ink-2">{row.label}</span>
                    <span className="tnum font-semibold text-ink">{n}</span>
                  </div>
                  <Meter value={pct} />
                </div>
              );
            })}
          </Card>
        </section>

        <section>
          <SectionTitle hint={`${waitingNew.length} waiting`}>
            Review queue
          </SectionTitle>
          {waitingNew.length === 0 ? (
            <Card className="p-6 text-center">
              <Icon name="check-circle" size={22} className="mx-auto text-brand" />
              <p className="mt-2 text-[13px] font-semibold text-ink-2">Queue is clear</p>
              <p className="mt-0.5 text-[11.5px] text-ink-4">
                Every proposal has a decision.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {lanes.map((lane) => {
                const rows = byLane(lane);
                if (rows.length === 0) return null;
                const view = TRACKS[lane];
                return (
                  <Card key={lane}>
                    <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
                      <Badge tone={view.tone}>{view.label}</Badge>
                      <span className="text-[11.5px] text-ink-3">{view.sla}</span>
                      <span className="tnum ml-auto text-[12px] font-semibold text-ink">
                        {rows.length}
                      </span>
                    </div>
                    <div className="divide-y divide-line">
                      {rows.map((p) => (
                        <QueueRow key={p.id} proposal={p} onOpen={onOpenProposal} />
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const score = (p: Proposal, cfg: ScoringConfig) =>
  p.scores ? totalScore(p.scores, cfg) : 0;

/** One line in the queue: the score, who it is, and how long they've waited. */
function QueueRow({
  proposal,
  onOpen,
}: {
  proposal: Proposal;
  onOpen: (id: string) => void;
}) {
  const { scoring } = useProposals();
  const total = proposal.scores ? totalScore(proposal.scores, scoring) : null;
  const waiting = daysWaiting(proposal);

  return (
    <button
      onClick={() => onOpen(proposal.id)}
      className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-canvas"
    >
      <span className="tnum grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-dark">
        {total ?? "—"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-ink">
          {proposal.eventName}
        </span>
        <span className="block truncate text-[11.5px] text-ink-3">
          {PARTNER_KINDS[proposal.partnerKind].label} ·{" "}
          {proposal.audienceSize.toLocaleString()} guests ·{" "}
          {proposal.codesNeeded.toLocaleString()} codes
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-[11.5px] whitespace-nowrap",
          waiting >= 7 ? "font-semibold text-warn" : "text-ink-4"
        )}
      >
        {waiting}d
      </span>
      <Icon name="arrow-right" size={16} className="shrink-0 text-ink-4" />
    </button>
  );
}
