import type { ReactNode } from "react";
import type { CashForecastOk, ForecastOk } from "@/features/scoring/forecast";
import type { ForecastEvent } from "@/features/proposals/proposalsApi";
import type { OfferTerms, PartnerKind } from "@/types/proposal";
import { PARTNER_KINDS } from "@/shared/domain/partner";
import { discountById, usd } from "@/shared/domain/promo";
import { cashOf } from "@/shared/domain/scheme";
import { formatDates } from "@/shared/format/dates";
import { Badge } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";

/**
 * What the offer's promo codes should cost, worked out step by step from the
 * offer as it stands: a new discount, cash amount, total or number of codes
 * changes the steps with it, so they always end on the figure beside them.
 */
export default function ForecastMath({
  forecast: f,
  eventName,
  terms,
  codesAsked,
  typed,
}: {
  /** For the discount in the offer. */
  forecast: ForecastOk;
  eventName: string;
  terms: OfferTerms;
  /** The number of codes in the proposal, when it gives one. */
  codesAsked: number | undefined;
  /** Staff typed the number of codes themselves. */
  typed: boolean;
}) {
  const s = terms.scheme;
  const events = f.closest_events;
  const label = discountById(s.discountId).label;
  const cash = cashOf(s);
  const perGuest = events.reduce((sum, e) => sum + e.cost_per_guest, 0) / events.length;
  const perCode = f.use_rate * f.avg_discount;
  const cost = s.codes * perCode;
  const left = terms.value - cash;
  const near10 = (n: number) => usd(Math.floor(n / 10 + 0.5) * 10);

  // Where the number of codes came from decides which steps explain it.
  const asked = s.codes === codesAsked;
  const fromGuests = !asked && !typed && f.codes_source === "suggested" && s.codes === f.suggested_codes;
  // The budget sets the codes only while it is used up; past the most codes allowed, some is left.
  const fromBudget = !asked && !fromGuests && !typed && Math.abs(left - cost) <= Math.max(perCode, 1);

  const steps: [title: string, body: ReactNode][] = [
    [
      `Look at the ${events.length} most similar past events with ${label}`,
      <EventTable events={events} eventName={eventName} perGuest={perGuest} forecast={f} showGuestCost={fromGuests} />,
    ],
    [
      "Work out what one code costs Grab",
      <Sum
        parts={[[percent(f.use_rate), "of codes get used"], ["×"], [cents(f.avg_discount), "per used code"]]}
        result={[mills(perCode), "per code given out"]}
      />,
    ],
  ];

  if (s.codes > 0) {
    if (fromGuests) {
      steps.push(
        [
          "Work out the promo code budget from the guest count",
          <Sum
            parts={[[f.expected_guests.toLocaleString(), "guests"], ["×"], [mills(perGuest), "per guest"]]}
            result={[usd(f.budget), "for promo codes"]}
            strong
          />,
        ],
        [
          "See how many codes that pays for",
          <Sum
            parts={[[usd(f.budget), "for promo codes"], ["÷"], [mills(perCode), "per code given out"]]}
            result={[s.codes.toLocaleString(), "codes, rounded down"]}
          />,
        ]
      );
    } else if (fromBudget) {
      if (cash > 0)
        steps.push([
          "Take the cash out of the total budget",
          <Sum
            parts={[[usd(terms.value), "total budget"], ["−"], [usd(cash), "cash"]]}
            result={[usd(left), "left for promo codes"]}
            strong
          />,
        ]);
      steps.push([
        "See how many codes that pays for",
        <Sum
          parts={[
            [usd(left), cash > 0 ? "left for promo codes" : "total budget, no cash"],
            ["÷"],
            [mills(perCode), "per code given out"],
          ]}
          result={[s.codes.toLocaleString(), "codes, rounded down"]}
          strong={cash === 0}
        />,
      ]);
    } else {
      steps.push([
        asked ? "Multiply by the codes they asked for" : "Multiply by the codes in this offer",
        <Sum
          parts={[
            [s.codes.toLocaleString(), asked ? "codes asked for" : "codes in this offer"],
            ["×"],
            [mills(perCode), "per code given out"],
          ]}
          result={[usd(cost), "for promo codes"]}
          strong
        />,
      ]);
    }
    if (cash > 0 && !fromBudget)
      steps.push([
        "Add the cash",
        <Sum
          parts={[[usd(cost), "promo codes"], ["+"], [usd(cash), "cash"]]}
          result={[usd(cash + cost), "expected total"]}
        />,
      ]);
    steps.push([
      "Allow for being wrong",
      <p className="text-[13px] leading-relaxed text-ink-2">
        {f.close_count} of {events.length} past events {f.close_count === 1 ? "is" : "are"} a close match (3 or more of
        4 things the same), so the codes could cost about {Math.round(f.range_pct * 100)}% lower or higher:{" "}
        <span className="tnum font-medium text-ink">
          {near10(cost * (1 - f.range_pct))} – {near10(cost * (1 + f.range_pct))}
        </span>
        , to the nearest $10.{cash > 0 && " The cash does not change: Grab pays all of it."}
      </p>,
    ]);
  }

  return (
    <div className="space-y-5">
      {steps.map(([title, body], i) => (
        <Step key={title} n={i + 1} title={title}>
          {body}
        </Step>
      ))}
      <p className="text-[12px] leading-relaxed text-ink-3">
        {s.codes === 0 && "There are no promo codes in this offer. Type a number of codes above to see what they would cost. "}
        This is an estimate, not a limit. Check that the past events are really like this one before you use it. Figures
        are rounded to show here, so your own sum may differ slightly.
      </p>
    </div>
  );
}

/**
 * The cash to offer, step by step: their ask, times the share of their own ask
 * that similar events got.
 */
export function CashMath({ forecast: f, eventName }: { forecast: CashForecastOk; eventName: string }) {
  const events = f.closest_events;
  const asked = f.cash_requested;
  const shares = events.map((e) => e.share);
  return (
    <div className="space-y-5">
      <Step n={1} title={`See what share of their ask the ${events.length} most similar past events got`}>
        <CashTable forecast={f} eventName={eventName} />
      </Step>
      {asked ? (
        <Step n={2} title="Take the same share of what they ask for">
          <Sum
            parts={[[usd(asked), "they asked for"], ["×"], [percent(f.average_share), "average share"]]}
            result={[usd(f.amount), "cash forecast"]}
            strong
          />
        </Step>
      ) : (
        <Step n={2} title="Use the average those events were paid">
          <p className="text-[13px] leading-relaxed text-ink-2">
            They asked for cash without an amount, so there is nothing to take a share of. The average,{" "}
            <span className="tnum font-medium text-ink">{usd(f.amount)}</span>, is only a rough guide. Ask the organizer
            how much they need.
          </p>
        </Step>
      )}
      <Step n={3} title="Allow for being wrong">
        <p className="text-[13px] leading-relaxed text-ink-2">
          {asked
            ? `Similar events got between ${percent(Math.min(...shares))} and ${percent(Math.max(...shares))} of their ask, so a fair amount could be `
            : "Those events were paid "}
          <span className="tnum font-medium text-ink">
            {usd(f.range_low)} – {usd(f.range_high)}
          </span>
          . {f.close_count} of {events.length} {f.close_count === 1 ? "is" : "are"} a close match (3 or more of 4 things
          the same).
        </p>
      </Step>
    </div>
  );
}

function CashTable({ forecast: f, eventName }: { forecast: CashForecastOk; eventName: string }) {
  const cell = "whitespace-nowrap px-3 py-2.5 text-right";
  const byShare = f.method === "share_of_ask";
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="tnum w-full text-[13px] text-ink-2">
        <thead>
          <tr className="border-b border-line bg-canvas text-[11px] text-ink-3">
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Past event
            </th>
            {["Asked for", "Grab paid", "Share"].map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {f.closest_events.map((e) => (
            <tr key={e.event_id} className="border-b border-line">
              <EventCell event={e} eventName={eventName} />
              <td className={cell}>{usd(e.cash_requested)}</td>
              <td className={cell}>{usd(e.cash_paid)}</td>
              <td className={cell}>{percent(e.share)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-brand-soft font-medium text-brand-dark">
            <th scope="row" colSpan={2} className="px-3 py-2.5 text-left font-medium">
              Average, used in the next step
            </th>
            <td className={cell}>{byShare ? "" : usd(f.amount)}</td>
            <td className={cell}>{byShare ? percent(f.average_share) : ""}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;
const cents = (n: number) => `$${n.toFixed(2)}`;
/** A third decimal, because this one gets multiplied by hundreds. */
const mills = (n: number) => `$${n.toFixed(3)}`;

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section>
      <h5 className="mb-2 flex items-center gap-2 text-[13px] font-medium text-ink">
        <span className="tnum grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] text-brand-dark">
          {n}
        </span>
        {title}
      </h5>
      <div className="sm:pl-7">{children}</div>
    </section>
  );
}

/** A figure and what it is, or an operator on its own. */
type Part = [figure: string, meaning?: string];

function Sum({ parts, result, strong }: { parts: Part[]; result: Part; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-canvas px-3.5 py-2.5">
      {[...parts, ["="] as Part].map(([figure, meaning], i) =>
        meaning ? (
          <Figure key={i} figure={figure} meaning={meaning} />
        ) : (
          <span key={i} className="text-[15px] text-ink-3">
            {figure}
          </span>
        )
      )}
      <Figure figure={result[0]} meaning={result[1]!} tone={strong ? "text-brand-dark" : undefined} />
    </div>
  );
}

function Figure({ figure, meaning, tone }: { figure: string; meaning: string; tone?: string }) {
  return (
    <span>
      <span className={cn("tnum block text-[15px] font-medium text-ink", tone)}>{figure}</span>
      <span className="block text-[11px] text-ink-3">{meaning}</span>
    </span>
  );
}

const MATCH_LABELS = {
  event_type: "event type",
  guest_band: "size",
  audience: "audience",
  booth: "booth",
} as const;

/** An event's name without its year, so each year's edition reads the same. */
const plainName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b20\d\d\b/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** A past event's name, marked when it is an earlier run of this same event. */
export function PastEventName({ name, eventName }: { name: string; eventName: string }) {
  const repeated = plainName(name) !== "" && plainName(name) === plainName(eventName);
  return (
    <span className="flex items-center gap-2">
      <span className="truncate">{name}</span>
      {repeated && <Badge tone="info">Repeated event</Badge>}
    </span>
  );
}

/** A past event, when it was, and what is not like this one. */
function EventCell({
  event: e,
  eventName,
}: {
  event: Pick<ForecastEvent, "event_name" | "event_type" | "event_date" | "matches" | "match_count">;
  eventName: string;
}) {
  const differs = (Object.keys(MATCH_LABELS) as (keyof typeof MATCH_LABELS)[]).filter((k) => !e.matches[k]);
  return (
    <th scope="row" className="min-w-[220px] px-3 py-2.5 text-left font-normal">
      <span className="block font-medium text-ink">
        <PastEventName name={e.event_name} eventName={eventName} />
      </span>
      <span className="mt-0.5 block text-[11px] text-ink-3">
        {PARTNER_KINDS[e.event_type as PartnerKind].short}
        {e.event_date && ` · ${formatDates(e.event_date)}`} · {e.match_count} of 4 match
        {differs.length > 0 && ` · different ${differs.map((k) => MATCH_LABELS[k]).join(", ")}`}
      </span>
    </th>
  );
}

function EventTable({
  events,
  eventName,
  perGuest,
  forecast: f,
  showGuestCost,
}: {
  events: ForecastEvent[];
  eventName: string;
  perGuest: number;
  forecast: ForecastOk;
  showGuestCost: boolean;
}) {
  const cell = "whitespace-nowrap px-3 py-2.5 text-right";
  const heads = ["Guests", "Codes given", "Codes used", "Share used", "Total cost", "Cost per used code"];
  if (showGuestCost) heads.push("Cost per guest");
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="tnum w-full text-[13px] text-ink-2">
        <thead>
          <tr className="border-b border-line bg-canvas text-[11px] text-ink-3">
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Past event
            </th>
            {heads.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
              <tr key={e.event_id} className="border-b border-line">
                <EventCell event={e} eventName={eventName} />
                <td className={cell}>{e.guests.toLocaleString()}</td>
                <td className={cell}>{e.codes_issued.toLocaleString()}</td>
                <td className={cell}>{e.codes_claimed.toLocaleString()}</td>
                <td className={cell}>{percent(e.use_rate)}</td>
                <td className={cell}>{usd(e.total_discount_cost)}</td>
                <td className={cell}>{cents(e.avg_discount)}</td>
                {showGuestCost && <td className={cell}>{mills(e.cost_per_guest)}</td>}
              </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-brand-soft font-medium text-brand-dark">
            <th scope="row" colSpan={4} className="px-3 py-2.5 text-left font-medium">
              Average, used in the steps below
            </th>
            <td className={cell}>{percent(f.use_rate)}</td>
            <td className={cell} />
            <td className={cell}>{cents(f.avg_discount)}</td>
            {showGuestCost && <td className={cell}>{mills(perGuest)}</td>}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
