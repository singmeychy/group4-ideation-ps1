import type { OfferTerms, Proposal } from "../types/proposal";
import { grabProvides, partnerProvides } from "../lib/counterproposal";
import { discountById, usd } from "../lib/promo";
import { schemeCost } from "../lib/scheme";
import { formatDates } from "../lib/dates";
import Icon from "./Icon";
import { cn } from "../lib/cn";

/**
 * An offer, read-only, as two columns: what Grab provides and what the
 * partner provides. Staff also see the value and expected cost; the
 * organizer never does — internal numbers stay internal.
 */
export default function OfferSummary({
  proposal,
  terms,
  audience,
  className,
}: {
  proposal: Proposal;
  terms: OfferTerms;
  audience: "staff" | "organizer";
  className?: string;
}) {
  const s = terms.scheme;
  const d = discountById(s.discountId);
  const staff = audience === "staff";

  return (
    <div className={cn("space-y-3", className)}>
      {staff && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure label="Value" value={usd(terms.value)} />
          <Figure label="Expected cost" value={usd(schemeCost(s))} />
          <Figure label="Codes" value={s.codes.toLocaleString()} />
          <Figure label="Expected use" value={`${Math.round(s.useRate * 100)}%`} />
        </div>
      )}

      <div className="grid gap-2.5 md:grid-cols-2">
        <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-dark">
            <Icon name="ticket" size={13} />
            What Grab provides
          </p>
          <ul className="mt-2 space-y-1.5">
            {grabProvides(terms).map((line) => (
              <li key={line} className="flex gap-2 text-[12.5px] leading-snug text-ink-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-brand-dark" />
                {line}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-ink-3">
            {d.kind}, capped at ${d.cap} per ride. Grab creates and sends the codes.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-3">
            <Icon name="handshake" size={13} />
            {staff ? "What the organizer provides" : "What you provide"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {partnerProvides(proposal, terms).map((line) => (
              <li key={line} className="flex gap-2 text-[12.5px] leading-snug text-ink-2">
                <Icon name="arrow-right" size={13} className="mt-0.5 shrink-0 text-ink-4" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
        <Icon name="calendar" size={13} className="shrink-0 text-ink-4" />
        Codes valid {formatDates(s.validFrom, s.validTo)} · {s.rideArea}
      </p>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-4">{label}</p>
      <p className="tnum mt-0.5 text-[15px] font-bold text-ink">{value}</p>
    </div>
  );
}
