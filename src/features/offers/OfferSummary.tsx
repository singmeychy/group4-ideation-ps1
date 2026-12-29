import type { OfferTerms, Proposal } from "@/types/proposal";
import { grabProvides, partnerProvides } from "@/shared/domain/counterproposal";
import { usd } from "@/shared/domain/promo";
import { cashOf, codesCost } from "@/shared/domain/scheme";
import { formatDates } from "@/shared/format/dates";
import Icon from "@/shared/ui/Icon";
import { cn } from "@/shared/ui/cn";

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
  const staff = audience === "staff";

  return (
    <div className={cn("space-y-3", className)}>
      {staff && s.codes > 0 && (
        <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
          <Figure label="Total budget" value={usd(terms.value)} />
          {cashOf(s) > 0 && <Figure label="Cash" value={usd(cashOf(s))} />}
          <Figure label="Expected cost of codes" value={s.useRate > 0 ? usd(codesCost(s)) : "—"} />
          <Figure label="Codes" value={s.codes.toLocaleString()} />
          <Figure label="Expected use" value={`${Math.round(s.useRate * 100)}%`} />
        </div>
      )}

      <div className="grid gap-2.5 @lg:grid-cols-2">
        <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-brand-dark">
            <Icon name="ticket" size={13} />
            What Grab provides
          </p>
          <ul className="mt-2 space-y-1.5">
            {grabProvides(terms).map((line) => (
              <li key={line} className="flex gap-2 text-[13px] leading-snug text-ink-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-brand-dark" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-3">
            <Icon name="handshake" size={13} />
            {staff ? "What the organizer provides" : "What you provide"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {partnerProvides(proposal, terms).map((line) => (
              <li key={line} className="flex gap-2 text-[13px] leading-snug text-ink-2">
                <Icon name="arrow-right" size={13} className="mt-0.5 shrink-0 text-ink-4" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {s.codes > 0 && (
        <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
          <Icon name="calendar" size={13} className="shrink-0 text-ink-4" />
          Codes valid {formatDates(s.validFrom, s.validTo)} · {s.rideArea}
        </p>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas px-3 py-2">
      <p className="text-[11px] font-medium text-ink-4">{label}</p>
      <p className="tnum mt-0.5 text-[15px] font-medium text-ink">{value}</p>
    </div>
  );
}
