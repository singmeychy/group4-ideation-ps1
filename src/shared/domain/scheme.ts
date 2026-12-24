import type { OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import type { PastDeal } from "@/data/pastDeals";
import { audienceSegment, counterAsks, type CounterAsk } from "@/shared/domain/partner";
import { discountById } from "@/shared/domain/promo";
import { expectedUseRate, type UseRate } from "@/shared/domain/valuation";
import { addDays } from "@/shared/format/dates";

/**
 * The offer the AI recommends: a promo scheme sized to the value estimate,
 * plus what Grab asks back. Every field is a starting point the reviewer
 * edits — and the portal never creates the codes themselves.
 */

export interface SchemeRecommendation {
  terms: OfferTerms;
  /** Every ask worth making, so a reviewer can tick some back on. */
  asks: CounterAsk[];
  useRate: UseRate;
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
  return s.codes * s.useRate * discountById(s.discountId).avgValue;
}

/**
 * Codes needed so that codes × use rate × average discount ≈ value — never
 * more than one per guest, because a code nobody can use is not value.
 */
export function codesFor(
  value: number,
  discountId: string,
  useRate: number,
  maxCodes: number
): number {
  const raw = value / (Math.max(useRate, 0.05) * discountById(discountId).avgValue);
  const rounded = Math.max(20, Math.round(raw / 10) * 10);
  return Math.min(rounded, Math.max(20, maxCodes));
}

/** Most codes the event can absorb: one per rider allowance per guest. */
export const maxCodes = (p: Proposal, perUser: number) => p.audienceSize * perUser;

export const rideAreaFor = (p: Proposal) => `Rides to or from ${p.location}`;

/** The scheme alone, for when the value or discount changes. */
export function buildScheme(
  p: Proposal,
  value: number,
  discountId: string,
  useRate: number,
  perUser = 1
): PromoScheme {
  return {
    discountId,
    codes: codesFor(value, discountId, useRate, maxCodes(p, perUser)),
    // Guests ride the evening before and the morning after, too.
    validFrom: addDays(p.date, -1),
    validTo: addDays(p.endDate || p.date, 1),
    rideArea: rideAreaFor(p),
    perUser,
    useRate,
  };
}

export function recommendScheme(
  p: Proposal,
  value: number,
  deals: PastDeal[]
): SchemeRecommendation {
  const useRate = expectedUseRate(p, deals);
  const asks = counterAsks(p);
  const inKind = /pickup|drop-off/i.test(p.keyAsk)
    ? ["Branded Grab pickup and drop-off point at the venue"]
    : [];

  return {
    terms: {
      value,
      scheme: buildScheme(p, value, pickDiscount(p), useRate.rate),
      asks: asks.map((a) => a.id),
      inKind,
    },
    asks,
    useRate,
  };
}
