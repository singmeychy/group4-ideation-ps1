import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { meritValue } from "../lib/valuation";
import { isCommitted, reachedAt, staffStatus } from "../lib/status";
import { usd } from "../lib/promo";
import Icon from "./Icon";
import { Badge, Card, Meter, SectionTitle, Stat } from "./ui";
import { inputClass } from "../lib/styles";
import { cn } from "../lib/cn";

/** Proposals still asking for money: in review, offered, or awaiting sign-off. */
const PENDING: Proposal["status"][] = [
  "submitted",
  "in_review",
  "organizer_countered",
  "offer_sent",
  "offer_accepted",
  "pending_approval",
];

const thisMonth = (time?: number) => {
  if (!time) return false;
  const d = new Date(time);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
};

/**
 * A preview of where the portal goes next: a monthly budget, what is already
 * committed, and an AI-suggested split of what is left across the pending
 * proposals, in proportion to merit. Purely mock — staff decide.
 */
export default function StaffBudget({ onOpenProposal }: { onOpenProposal: (id: string) => void }) {
  const { proposals, pastDeals, scoring, budget, dispatch } = useProposals();

  const committed = proposals.filter(
    (p) => isCommitted(p.status) && thisMonth(reachedAt(p, "approved"))
  );
  const committedValue = committed.reduce((n, p) => n + (p.offer?.value ?? 0), 0);
  const remaining = Math.max(0, budget - committedValue);

  const pending = proposals
    .filter((p) => PENDING.includes(p.status))
    .map((p) => {
      const est = meritValue(p, pastDeals, scoring);
      return { p, est, mid: p.offer?.value ?? est.mid };
    });
  const pendingTotal = pending.reduce((n, x) => n + x.mid, 0);
  const meritTotal = pending.reduce((n, x) => n + x.est.merit, 0) || 1;
  const fits = pendingTotal <= remaining;

  // Share of what is left, by merit — never more than the high estimate.
  const rows = pending
    .map((x) => ({
      ...x,
      suggested: fits
        ? x.mid
        : Math.min(x.est.high, Math.round(((remaining * x.est.merit) / meritTotal) / 10) * 10),
    }))
    .sort((a, b) => b.est.merit - a.est.merit);

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-medium text-ink">Budget</h2>
          <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[11px] font-medium text-info">
            Coming next
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-3.5">
          <label className="block">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
              <Icon name="wallet" size={13} />
              Monthly budget (USD)
            </span>
            <input
              inputMode="numeric"
              value={budget}
              onChange={(e) =>
                dispatch({ type: "setBudget", budget: Number(e.target.value.replace(/[^0-9]/g, "")) || 0 })
              }
              className={cn(inputClass, "tnum mt-1.5 text-lg font-medium")}
            />
          </label>
        </Card>
        <Stat
          icon="check-circle"
          label="Committed this month"
          value={usd(committedValue)}
        />
        <Stat icon="chart" label="Remaining" value={usd(remaining)} />
        <Stat
          icon="clock"
          label="Pending at mid value"
          value={usd(pendingTotal)}
        />
      </div>

      <Card className="p-4">
        <div className="mb-1.5 flex justify-between text-[12px] text-ink-3">
          <span>Committed {usd(committedValue)}</span>
          <span>Budget {usd(budget)}</span>
        </div>
        <Meter value={budget ? (committedValue / budget) * 100 : 0} className="h-2.5" />
        <p className="mt-2 text-[12px] text-ink-3">
          {fits
            ? "What is left covers every pending proposal at its mid value."
            : `Pending proposals add up to ${usd(pendingTotal)} — ${usd(pendingTotal - remaining)} more than is left.`}
        </p>
      </Card>

      <section>
        <SectionTitle>Suggested split of the remaining budget</SectionTitle>
        <Card className="divide-y divide-line">
          {rows.map(({ p, mid, suggested }) => (
            <button
              key={p.id}
              onClick={() => onOpenProposal(p.id)}
              className="flex w-full flex-wrap items-center gap-3 p-3.5 text-left transition-colors hover:bg-canvas"
            >
              <span className="min-w-[180px] flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{p.eventName}</span>
                <span className="mt-0.5 flex items-center gap-1.5">
                  <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
                </span>
              </span>
              <span className="w-24 text-right">
                <span className="block text-[11px] text-ink-4">
                  {p.offer ? "Offered" : "Mid value"}
                </span>
                <span className="tnum block text-[13px] font-medium text-ink-2">{usd(mid)}</span>
              </span>
              <span className="w-24 text-right">
                <span className="block text-[11px] text-ink-4">Suggested</span>
                <span className="tnum block text-[13px] font-medium text-ink">{usd(suggested)}</span>
              </span>
            </button>
          ))}
        </Card>
      </section>
    </div>
  );
}
