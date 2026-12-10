import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { meritValue } from "../lib/valuation";
import { inReview, isCommitted, reachedAt, staffStatus } from "../lib/status";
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

/** Stages in workflow order, for the pipeline. */
const PIPELINE: { label: string; match: (p: Proposal) => boolean }[] = [
  { label: "In review", match: (p) => inReview(p.status) },
  { label: "Offer with organizer", match: (p) => p.status === "offer_sent" },
  {
    label: "Awaiting internal approval",
    match: (p) => p.status === "pending_approval" || p.status === "offer_accepted",
  },
  { label: "Agreement drafting", match: (p) => p.status === "approved" },
  { label: "Out for signature", match: (p) => p.status === "agreement_sent" },
  { label: "Signed", match: (p) => p.status === "signed" },
  { label: "Declined", match: (p) => p.status === "declined" },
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
  const signing = proposals.filter((p) => p.status === "agreement_sent");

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
    note: string;
    go?: StaffSection;
  }[] = [
    {
      icon: "clipboard",
      label: "Waiting for review",
      value: String(review.length),
      note: review.length
        ? `oldest ${Math.max(...review.map(daysWaiting))}d`
        : "queue is clear",
      go: "proposals",
    },
    {
      icon: "send",
      label: "Offers with organizers",
      value: String(offers.length),
      note: "waiting to accept or counter",
      go: "proposals",
    },
    {
      icon: "shield",
      label: "Awaiting approval",
      value: String(approvals.length),
      note: "internal sign-off",
      go: "approvals",
    },
    {
      icon: "pen",
      label: "Out for signature",
      value: String(signing.length),
      note: "agreements sent",
      go: "agreements",
    },
    {
      icon: "clock",
      label: "Submission → signed",
      value: avgDays === null ? "—" : `${Math.round(avgDays)}d`,
      note: `average across ${signed.length} signed`,
    },
    {
      icon: "wallet",
      label: "Committed this month",
      value: usd(committed),
      note: "approved value",
      go: "budget",
    },
  ];

  // Longest-waiting first: the order nobody should be left at the bottom of.
  const queue = [...review].sort((a, b) => a.submittedAt - b.submittedAt);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Overview</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Every event proposal from the portal, from first read to signed agreement.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {stats.map((s) => {
          const inner = (
            <>
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-4">
                <Icon name={s.icon} size={13} />
                {s.label}
              </p>
              <p className="tnum mt-1 text-2xl font-bold text-ink">{s.value}</p>
              <p className="mt-0.5 text-[11px] text-ink-4">{s.note}</p>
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
          <Card className="space-y-3 p-4">
            {PIPELINE.map((row) => {
              const n = proposals.filter(row.match).length;
              const pct = proposals.length ? (n / proposals.length) * 100 : 0;
              return (
                <div key={row.label}>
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
          <SectionTitle hint={`${queue.length} waiting · longest first`}>Review queue</SectionTitle>
          {queue.length === 0 ? (
            <Card className="p-6 text-center">
              <Icon name="check-circle" size={22} className="mx-auto text-brand" />
              <p className="mt-2 text-[13px] font-semibold text-ink-2">Queue is clear</p>
              <p className="mt-0.5 text-[11.5px] text-ink-4">Every proposal has an offer or a decision.</p>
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
                    <span className="tnum grid h-10 min-w-[58px] shrink-0 place-items-center rounded-xl bg-muted-soft px-2 text-[12.5px] font-bold text-ink-2">
                      {est ? usd(est.mid) : "…"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">{p.eventName}</span>
                      <span className="block truncate text-[11.5px] text-ink-3">
                        {PARTNER_KINDS[p.partnerKind].short} · {p.audienceSize.toLocaleString()} guests
                      </span>
                    </span>
                    {p.status !== "submitted" && (
                      <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
                    )}
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap text-[11.5px]",
                        waiting >= 7 ? "font-semibold text-warn" : "text-ink-4"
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
