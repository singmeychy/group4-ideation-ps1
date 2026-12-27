import type { Forecast } from "@/features/proposals/proposalsApi";
import { usd } from "@/shared/domain/promo";
import { Card } from "@/shared/ui/ui";
import { PanelHead } from "@/features/scoring/AiReview";

const rate = (v: number) => `$${v.toFixed(4)}`;

type ForecastOk = Extract<Forecast, { status: "ok" }>;

/**
 * Suggested sponsorship budget breakdown, driven by the live EventDesk AI
 * forecast (`GET /api/proposals/:id/estimate`). Shows the planning range and
 * the step-by-step math over the three closest past events.
 */
export function SponsorshipBudget({
  forecast,
  guests,
  offer,
}: {
  forecast: ForecastOk;
  guests: number;
  offer: number | null;
}) {
  const matches = forecast.closest_events.map((ev) => {
    const unit = ev.total_discount_cost / Math.max(1, ev.guests);
    const different = Object.entries(ev.matches)
      .filter(([, matched]) => !matched)
      .map(([k]) => k.replaceAll("_", " "));
    return { ev, unit, different };
  });
  const avgUnit =
    matches.length > 0
      ? matches.reduce((sum, m) => sum + m.unit, 0) / matches.length
      : forecast.budget / Math.max(1, guests);
  const pct = Math.round(forecast.range_pct * 100);
  const mid = Math.round(forecast.budget);
  const low = Math.round(forecast.range_low);
  const high = Math.round(forecast.range_high);

  return (
    <Card className="p-5">
      <PanelHead
        icon="wallet"
        title="Suggested sponsorship budget"
        subtitle="Based on the three closest past events · redeemed discounts"
      />
      <div role="group" aria-label="Total sponsorship planning range" className="tnum pt-2">
        <div className="grid grid-cols-[1fr_2fr_1fr] items-end gap-1 text-xs text-ink-3">
          <div>
            Lower
            <span className="mt-1 block text-base font-medium text-ink sm:text-lg">
              {usd(low)}
            </span>
          </div>
          <div className="text-center font-medium text-brand-dark">
            Suggested budget
            <strong className="mt-1 block text-2xl font-semibold leading-tight sm:text-3xl">
              {usd(mid)}
            </strong>
          </div>
          <div className="text-right">
            Upper
            <span className="mt-1 block text-base font-medium text-ink sm:text-lg">
              {usd(high)}
            </span>
          </div>
        </div>
        <div aria-hidden="true" className="relative mx-1 mb-5 mt-3 h-2 rounded-full bg-brand-line">
          <span className="absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-dark bg-surface" />
          <span className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-brand-dark shadow-sm" />
          <span className="absolute right-0 top-1/2 h-3 w-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-dark bg-surface" />
        </div>
      </div>

      <div className="tnum flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm">{rate(avgUnit)} per guest</span>
        {offer !== null && (
          <span className="ml-auto rounded-lg bg-canvas px-3 py-2 text-sm">
            {offer === mid
              ? "Offer matches benchmark"
              : `${usd(Math.abs(offer - mid))} ${offer > mid ? "above" : "below"} benchmark`}
          </span>
        )}
      </div>

      {matches.length > 0 && (
        <details className="mt-4 border-t border-line pt-3 text-[13px]">
          <summary className="cursor-pointer font-medium text-brand-dark">Why this amount?</summary>
          <p className="my-3">
            1. Compare the {matches.length} closest events by event type, guest size band, audience
            and booth.
          </p>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="tnum w-full whitespace-nowrap text-right [&_td]:px-3 [&_td]:py-2.5 [&_th]:p-3">
              <thead className="bg-canvas text-[12px] text-ink-3">
                <tr>
                  <th className="text-left">Past event</th>
                  <th>Guests</th>
                  <th>Codes used</th>
                  <th>Total cost</th>
                  <th>Cost / guest</th>
                </tr>
              </thead>
              <tbody>
                {matches.map(({ ev, unit, different }) => (
                  <tr key={ev.event_id} className="border-t border-line">
                    <td className="text-left">
                      {ev.event_name}
                      <div className="text-xs text-ink-3">
                        {ev.match_count}/4 match
                        {different.length
                          ? ` · Different ${different.join(", ")}`
                          : " · All criteria match"}
                      </div>
                    </td>
                    <td>{ev.guests.toLocaleString()}</td>
                    <td>
                      {ev.codes_claimed}/{ev.codes_issued}
                    </td>
                    <td>${ev.total_discount_cost.toFixed(2)}</td>
                    <td>{rate(unit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-brand-soft font-medium text-brand-dark">
                <tr>
                  <td colSpan={4} className="text-left">
                    Equal weight per event
                  </td>
                  <td>{rate(avgUnit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="my-3">
            2. Divide each event&apos;s cost by its guests, then average the rates:
          </p>
          <div className="tnum rounded-lg bg-canvas p-3">
            ({matches.map((m) => rate(m.unit)).join(" + ")}) ÷ {matches.length} ≈ {rate(avgUnit)}{" "}
            per guest
          </div>
          <p className="my-3">3. Multiply by this proposal&apos;s guest count:</p>
          <div className="tnum rounded-lg bg-canvas p-3">
            {guests.toLocaleString()} guests × {rate(avgUnit)} ≈ <strong>{usd(mid)}</strong>
          </div>
          <p className="mt-3 text-xs text-ink-3">
            {forecast.close_count} of {matches.length} events match at least three criteria. The ±
            {pct}% planning range is rounded to $10.
          </p>
        </details>
      )}
    </Card>
  );
}
