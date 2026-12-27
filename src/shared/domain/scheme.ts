import type { OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import { audienceSegment, counterAsks, type CounterAsk } from "@/shared/domain/partner";
import { discountById } from "@/shared/domain/promo";
import { addDays } from "@/shared/format/dates";

export interface SchemeRecommendation {
  terms: OfferTerms;
  /** Every ask worth making, so a reviewer can tick some back on. */
  asks: CounterAsk[];
}

/**
 * Which discount fits the crowd. Weddings and KOL events have few guests on
 * long late trips, so one generous ride beats many small ones. Students and
 * young professionals respond to a big percentage. Very large crowds spread
 * the money thinner.
 */
export function pickDiscount(p: Proposal): string {
  if (p.partnerKind === "wedding" || p.partnerKind === "kol") return "free5";
  if (p.audienceSize > 2000) return "pct30";
  const segment = audienceSegment(p);
  if (segment === "students" || segment === "young-pro") return "pct50";
  return "flat1";
}

/** Expected cost of a scheme: codes × share used × average discount. */
export function schemeCost(s: PromoScheme): number {
  return (s.cash ?? 0) + s.codes * s.useRate * (s.avgDiscount ?? discountById(s.discountId).avgValue);
}

/** Most codes the event can absorb: one per rider allowance per guest. */
export const maxCodes = (p: Proposal, perUser: number) => p.audienceSize * perUser;

export const rideAreaFor = (p: Proposal) => `Rides to or from ${p.location}`;

/** Start with the organizer's request. Staff can add codes explicitly. */
export function recommendScheme(p: Proposal): SchemeRecommendation {
  const request = p.keyAsk.split(" — ")[0] ?? "";
  const cash = Number(request.match(/cash sponsorship:\s*\$([\d,]+)/i)?.[1]?.replaceAll(",", "")) || 0;
  const codes = /promo codes for guests/i.test(request) ? p.codesNeeded : 0;
  const type = /free ride/i.test(p.keyAsk)
    ? "free5"
    : /30%/.test(p.keyAsk)
      ? "pct30"
      : /50%/.test(p.keyAsk)
        ? "pct50"
        : /\$1 off/.test(p.keyAsk)
          ? "flat1"
          : pickDiscount(p);
  const asks = counterAsks(p);
  const inKind = /pickup & drop-off point/i.test(request)
    ? ["Branded Grab pickup and drop-off point at the venue"]
    : [];

  return {
    terms: {
      value: cash,
      scheme: {
        cash,
        codes,
        discountId: type,
        useRate: 0,
        perUser: 1,
        validFrom: addDays(p.date, -1),
        validTo: addDays(p.endDate || p.date, 1),
        rideArea: rideAreaFor(p),
      },
      asks: asks.map((a) => a.id),
      inKind,
    },
    asks,
  };
}

export function describeOffer(s: PromoScheme) {
  return (
    [
      s.cash ? "$" + s.cash.toLocaleString("en-US") + " cash" : "",
      s.codes ? s.codes.toLocaleString() + " codes · " + discountById(s.discountId).label : "",
    ]
      .filter(Boolean)
      .join(" + ") || "No amount set"
  );
}
