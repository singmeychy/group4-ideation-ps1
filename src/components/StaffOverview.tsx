import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { meritValue } from "../lib/valuation";
import { inReview, isCommitted, queueStage, reachedAt, staffStatus } from "../lib/status";
import { PARTNER_KINDS, daysWaiting } from "../lib/partner";
import { usd } from "../lib/promo";
import Icon, { type IconName } from "./Icon";
import { Badge, Card, Meter, SectionTitle } from "./ui";
import type { StaffSection } from "./StaffNav";
import { cn } from "../lib/cn";

interface Props {
  onOpenProposal: (id: string) => void;
  onOpenSection: (section: StaffSection) => void;
}

type Match = (p: Proposal) => boolean;
const is = (...statuses: Proposal["status"][]): Match => (p) => statuses.includes(p.status);

/** The pipeline under the same three statuses as the Proposals list. */
const PIPELINE: { label: string; match: Match; steps: { label: string; match: Match }[] }[] = [
  { label: "New", match: is("submitted"), steps: [] },
  {
    label: "In review",
    match: (p) => queueStage(p.status) === "review",
    steps: [
      { label: "Reviewing", match: is("in_review", "organizer_countered") },
      { label: "Waiting on organizer", match: is("offer_sent") },
      { label: "Grab approval", match: is("offer_accepted", "pending_approval") },
      { label: "Agreement", match: is("approved", "agreement_sent") },
    ],
  },
  {
    label: "Closed",
    match: (p) => queueStage(p.status) === "closed",
    steps: [
      { label: "Signed", match: is("signed") },
      { label: "Declined", match: is("declined") },
    ],
  },
];

const thisMonth = (time?: number) => {
  if (!time) return false;
  const d = new Date(time);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
};

export default function StaffOverview({ onOpenProposal, onOpenSection }: Props) {
  const { proposals, pastDeals, scoring } = useProposals();

  const review = proposals.filter((p) => inReview(p.status));
  const offers = proposals.filter((p) => p.status === "offer_sent");
  const approvals = proposals.filter(
    (p) => p.status === "pending_approval" || p.status === "offer_accepted"
  );
  const agreements = proposals.filter(
    (p) => p.status === "approved" || p.status === "agreement_sent"
  );

  const signed = proposals.filter((p) => p.status === "signed" && reachedAt(p, "signed"));
  const avgDays = signed.length
    ? signed.reduce((n, p) => n + (reachedAt(p, "signed")! - p.submittedAt) / 86_400_000, 0) /
      signed.length
    : null;

  const committed = proposals
    .filter((p) => isCommitted(p.status) && thisMonth(reachedAt(p, "approved")))
    .reduce((n, p) => n + (p.offer?.value ?? 0), 0);

  const stats: {
    icon: IconName;
    label: string;
    value: string;
    go?: StaffSection;
  }[] = [
    {
      icon: "clipboard",
      label: "To review",
      value: String(review.length),
      go: "proposals",
    },
    {
      icon: "send",
      label: "Waiting on organizer",
      value: String(offers.length),
      go: "proposals",
    },
    {
      icon: "shield",
      label: "Grab approval",
      value: String(approvals.length),
      go: "approvals",
    },
    {
      icon: "pen",
      label: "Agreement",
      value: String(agreements.length),
      go: "agreements",
    },
    {
      icon: "clock",
      label: "Submission → signed",
      value: avgDays === null ? "—" : `${Math.round(avgDays)}d`,
    },
    {
      icon: "wallet",
      label: "Committed this month",
      value: usd(committed),
      go: "budget",
    },
  ];

  // Longest-waiting first: the order nobody should be left at the bottom of.
  const queue = [...review].sort((a, b) => a.submittedAt - b.submittedAt);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-medium text-ink">Overview</h2>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {stats.map((s) => {
          const inner = (
            <>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
                <Icon name={s.icon} size={13} />
                {s.label}
              </p>
              <p className="tnum mt-1 text-2xl font-medium text-ink">{s.value}</p>
            </>
          );
          return s.go ? (
            <button
              key={s.label}
              onClick={() => onOpenSection(s.go!)}
              className="rounded-card border border-line bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line"
            >
              {inner}
            </button>
          ) : (
            <Card key={s.label} className="p-3.5">
              {inner}
            </Card>
          );
        })}
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section>
          <SectionTitle hint={`${proposals.length} total`}>Pipeline</SectionTitle>
          <Card className="divide-y divide-line">
            {PIPELINE.map((group) => {
              const n = proposals.filter(group.match).length;
              const pct = proposals.length ? (n / proposals.length) * 100 : 0;
              return (
                <div key={group.label} className="p-4">
                  <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                    <span className="font-medium text-ink">{group.label}</span>
                    <span className="tnum font-medium text-ink">{n}</span>
                  </div>
                  <Meter value={pct} />
                  {group.steps.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5 border-l border-line pl-3">
                      {group.steps.map((step) => (
                        <li key={step.label} className="flex items-baseline justify-between text-[13px]">
                          <span className="text-ink-3">{step.label}</span>
                          <span className="tnum text-ink-2">
                            {proposals.filter(step.match).length}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </Card>
        </section>

        <section>
          <SectionTitle hint={`${queue.length} waiting · longest first`}>Review queue</SectionTitle>
          {queue.length === 0 ? (
            <Card className="p-6 text-center">
              <Icon name="check-circle" size={22} className="mx-auto text-brand" />
              <p className="mt-2 text-[13px] font-medium text-ink-2">Queue is clear</p>
            </Card>
          ) : (
            <Card className="divide-y divide-line">
              {queue.map((p) => {
                const waiting = daysWaiting(p);
                const est = p.scores ? meritValue(p, pastDeals, scoring) : null;
                return (
                  <button
                    key={p.id}
                    onClick={() => onOpenProposal(p.id)}
                    className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-canvas"
                  >
                    <span className="tnum grid h-10 min-w-[58px] shrink-0 place-items-center rounded-xl bg-muted-soft px-2 text-[13px] font-medium text-ink-2">
                      {est ? usd(est.mid) : "…"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{p.eventName}</span>
                      <span className="block truncate text-[12px] text-ink-3">
                        {PARTNER_KINDS[p.partnerKind].short} · {p.audienceSize.toLocaleString()} guests
                      </span>
                    </span>
                    {p.status !== "submitted" && (
                      <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
                    )}
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap text-[12px]",
                        waiting >= 7 ? "font-medium text-warn" : "text-ink-4"
                      )}
                    >
                      {waiting}d
                    </span>
                    <Icon name="arrow-right" size={16} className="shrink-0 text-ink-4" />
                  </button>
                );
              })}
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
