import type { Budget } from "@/features/proposals/proposalsApi";
import { usd } from "@/shared/domain/promo";
import { Card } from "@/shared/ui/ui";
import { PanelHead } from "./AiReview";

const rate = (v: number) => "$" + v.toFixed(4);
export function SponsorshipBudget({
  budget,
  guests,
  offer,
  source,
}: {
  budget: Budget;
  guests: number;
  offer: number | null;
  source: string;
}) {
  const b = {
    source,
    mid: budget.suggested,
    low: budget.lower,
    high: budget.upper,
    unit: budget.cost_per_guest,
    close: budget.close_count,
    spread: budget.range_pct,
    matches: budget.closest_events.map((e) => ({
      d: { id: e.event_id, name: e.event_name, guests: e.guests, cashPaid: e.cash_paid },
      total: e.total_sponsorship_cost,
      unit: e.cost_per_guest,
      score: e.match_count,
      different: Object.keys(e.matches)
        .filter((k) => !e.matches[k as keyof typeof e.matches])
        .map((k) => k.replaceAll("_", " ")),
    })),
  };
  const pct = Math.round(100 * b.spread);
  return (
    <Card className="p-5">
      <PanelHead
        icon="wallet"
        title="Suggested sponsorship budget"
        subtitle={
          (b.source === "verified-real" ? "Verified real events" : "Synthetic V2 history") +
          " · cash paid and redeemed discounts"
        }
      />
      <div role="group" aria-label="Total sponsorship planning range" className="tnum pt-2">
        <div className="grid grid-cols-[1fr_2fr_1fr] items-end gap-1 text-xs text-ink-3">
          <div>
            Lower<span className="mt-1 block text-base font-medium text-ink sm:text-lg">{usd(b.low)}</span>
          </div>
          <div className="text-center font-medium text-brand-dark">
            Suggested total sponsorship
            <strong className="mt-1 block text-2xl font-semibold leading-tight sm:text-3xl">
              {usd(b.mid)}
            </strong>
          </div>
          <div className="text-right">
            Upper<span className="mt-1 block text-base font-medium text-ink sm:text-lg">{usd(b.high)}</span>
          </div>
        </div>
        <div aria-hidden="true" className="relative mx-1 mb-5 mt-3 h-2 rounded-full bg-brand-line">
          <span className="absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-dark bg-surface" />
          <span className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-brand-dark shadow-sm" />
          <span className="absolute right-0 top-1/2 h-3 w-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-dark bg-surface" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 tnum">
        <span className="text-sm">{rate(b.unit)} per guest</span>
        {offer !== null && (
          <span className="ml-auto rounded-lg bg-canvas px-3 py-2 text-sm">
            {offer === b.mid
              ? "Offer matches benchmark"
              : usd(Math.abs(offer - b.mid)) + (offer > b.mid ? " above" : " below") + " benchmark"}
          </span>
        )}
      </div>
      <details open className="mt-4 border-t border-line pt-3 text-[13px]">
        <summary className="cursor-pointer font-medium text-brand-dark">Why this amount?</summary>
        <p className="my-3">
          1. Compare the three closest events by event type, guest size band, audience and booth. Ties favor
          the closest guest count.
        </p>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-right tnum whitespace-nowrap [&_td]:px-3 [&_td]:py-3 [&_th]:p-3">
            <thead className="bg-canvas text-[12px] text-ink-3">
              <tr>
                <th className="text-left">Past event</th>
                <th>Guests</th>
                <th>Cash paid</th>
                <th>Discounts</th>
                <th>Total spend</th>
                <th>Cost / guest</th>
              </tr>
            </thead>
            <tbody>
              {b.matches.map(({ d, total, unit, score, different }) => (
                <tr key={d.id} className="border-t border-line">
                  <td className="text-left">
                    {d.name}
                    <div className="text-xs text-ink-3">
                      {score}/4 match
                      {different.length ? " · Different " + different.join(", ") : " · All criteria match"}
                    </div>
                  </td>
                  <td>{d.guests.toLocaleString()}</td>
                  <td>{d.cashPaid == null ? "—" : "$" + d.cashPaid.toFixed(2)}</td>
                  <td>${(total - (d.cashPaid ?? 0)).toFixed(2)}</td>
                  <td>${total.toFixed(2)}</td>
                  <td>{rate(unit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-brand-soft text-brand-dark font-medium">
              <tr>
                <td colSpan={5} className="text-left">
                  Equal weight per event
                </td>
                <td>{rate(b.unit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="my-3">
          2. Divide each event’s total by its guest count, then average the three rates.
        </p>
        <div className="rounded-lg bg-canvas p-3 tnum">
          ({b.matches.map((m) => rate(m.unit)).join(" + ")}) ÷ 3 ≈ {rate(b.unit)} per guest
        </div>
        <p className="my-3">3. Multiply by this proposal’s guest count.</p>
        <div className="rounded-lg bg-canvas p-3 tnum">
          {guests.toLocaleString()} guests × {rate(b.unit)} ≈ <strong>{usd(b.mid)}</strong>
        </div>
        <p className="mt-3 text-xs text-ink-3">
          {b.close} of 3 events match at least three criteria. The ±{pct}% planning range is rounded to $10.
          Calculations use unrounded rates.
        </p>
      </details>
    </Card>
  );
}
