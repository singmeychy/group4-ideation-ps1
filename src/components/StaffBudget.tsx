import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { meritValue } from "../lib/valuation";
import { isCommitted, reachedAt } from "../lib/status";
import { usd } from "../lib/promo";
import Icon from "./Icon";
import { Card, Meter, Stat } from "./ui";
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
 * This month's budget at a glance: the budget itself (editable), what is
 * committed, what is left, and what the open proposals would cost.
 */
export function BudgetSummary() {
  const { proposals, pastDeals, scoring, budget, dispatch } = useProposals();
  const committedValue = proposals
    .filter((p) => isCommitted(p.status) && thisMonth(reachedAt(p, "approved")))
    .reduce((n, p) => n + (p.offer?.value ?? 0), 0);
  const remaining = Math.max(0, budget - committedValue);
  const pendingTotal = proposals
    .filter((p) => PENDING.includes(p.status))
    .reduce((n, p) => n + (p.offer?.value ?? meritValue(p, pastDeals, scoring).mid), 0);
  const fits = pendingTotal <= remaining;

  return (
    <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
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
    </div>
  );
}
