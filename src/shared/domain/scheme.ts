import type { OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import { audienceSegment } from "@/shared/domain/partner";
import { discountById, usd } from "@/shared/domain/promo";

/**
 * The offer the AI recommends: a promo scheme sized to the value estimate,
 * plus what Grab asks back. Every field is a starting point the reviewer
 * edits — and the portal never creates the codes themselves.
 */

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

/** The discount the organizer named in their ask, when it is one Grab offers. */
export function askedDiscount(p: Proposal): string | null {
  const ask = p.keyAsk;
  if (/\bfree (grab )?rides?\b/i.test(ask)) return "free5";
  if (/\$1(\.00)? off\b/i.test(ask)) return "flat1";
  const percent = ask.match(/\b(50|30)% off\b/i)?.[1];
  return percent ? `pct${percent}` : null;
}

/** The forecast's figure when there is one, else the past-campaign average. */
export const avgDiscount = (s: Pick<PromoScheme, "discountId" | "avgDiscount">) =>
  s.avgDiscount ?? discountById(s.discountId).avgValue;

/** USD of cash in the offer. */
export const cashOf = (s: PromoScheme) => s.cash ?? 0;

/** Cash and no codes, so nothing about codes applies to it. */
export const cashOnly = (s: PromoScheme) => cashOf(s) > 0 && s.codes === 0;

/** Without a use rate there is no cost to state for codes, and none is made up. */
export const costLabel = (s: PromoScheme) =>
  s.codes === 0
    ? cashOf(s) > 0
      ? usd(cashOf(s))
      : "—"
    : s.useRate > 0
      ? `≈ ${usd(schemeCost(s))}`
      : "—";

/** The terms of an offer that was sent, to start the next one from. */
export const termsOf = ({ value, scheme, asks, inKind }: OfferTerms): OfferTerms => ({
  value,
  scheme,
  asks,
  inKind,
});

/** Whether there is anything in the offer to send yet. */
export const hasOffer = ({ scheme: s, inKind }: OfferTerms) =>
  cashOf(s) > 0 || s.codes > 0 || inKind.some((x) => x.trim());

/** "$400 cash + 600 codes · 50% off, up to $3", or either part alone. */
export const offerLabel = (s: PromoScheme) =>
  [
    cashOf(s) > 0 && `${usd(cashOf(s))} cash`,
    s.codes > 0 && `${s.codes.toLocaleString()} codes · ${discountById(s.discountId).label}`,
  ]
    .filter(Boolean)
    .join(" + ") || "Not started";

/**
 * What the organizer picked, with the numbers they gave. The form writes the
 * picks before the dash and their own details after it, so only the picks are
 * read; an amount is null when they gave none.
 */
export function pickedAsks(keyAsk: string) {
  const picked = keyAsk.split(" — ")[0]!;
  const codes = picked.match(/promo codes for guests(?:: ([\d,]*\d))?/i);
  const cash = picked.match(/cash sponsorship(?:: (\$[\d,]*\d))?/i);
  return {
    codes: codes && { amount: codes[1] ?? null },
    cash: cash && { amount: cash[1] ?? null },
  };
}

/** How many codes the organizer asked for, when they gave a number. */
export const askedCodes = (p: Proposal): number | undefined =>
  Number(pickedAsks(p.keyAsk).codes?.amount?.replace(/,/g, "")) || undefined;

/** The cash the organizer asked for, when they gave an amount. */
export const askedCash = (p: Proposal): number | undefined =>
  Number(pickedAsks(p.keyAsk).cash?.amount?.replace(/[$,]/g, "")) || undefined;

/** What the codes should cost: codes × share used × average discount. */
export const codesCost = (s: PromoScheme) => s.codes * s.useRate * avgDiscount(s);

/** What the whole offer should cost: the cash, and what the codes should. */
export const schemeCost = (s: PromoScheme) => cashOf(s) + codesCost(s);

/* --------------------------------------------------------- Cash and codes
 * One total, in two parts. Cash is paid in full; the rest buys codes. A
 * change to the total or the cash moves the codes, and a change to the codes
 * moves the total, so the two parts always explain the figure above them.
 */

/** The most one offer can come to. The backend holds the same limit. */
const MAX_TOTAL = 1_000_000;

const withCash = (s: PromoScheme, cash: number): PromoScheme => ({ ...s, cash: cash > 0 ? cash : undefined });

/** The codes a budget pays for. With no use rate to size on, they stay put. */
function codesWithin(budget: number, s: PromoScheme, most: number): number {
  const each = s.useRate * avgDiscount(s);
  if (!(each > 0)) return s.codes;
  // Half a dollar over still reads as the same budget.
  return Math.max(0, Math.min(Math.floor((budget + 0.5) / each), most));
}

/** A new total: the cash stays and the codes take what is left. */
export function setTotal(t: OfferTerms, total: number, most: number): OfferTerms {
  const cash = cashOf(t.scheme);
  const value = Math.min(Math.max(total, cash), MAX_TOTAL);
  return { ...t, value, scheme: { ...t.scheme, codes: codesWithin(value - cash, t.scheme, most) } };
}

/** New cash: the total stays, unless the cash alone is more than it. */
export function setCash(t: OfferTerms, amount: number, most: number): OfferTerms {
  const cash = Math.min(amount, MAX_TOTAL);
  return setTotal({ ...t, scheme: withCash(t.scheme, cash) }, Math.max(t.value, cash), most);
}

/** The total that matches the parts. Left alone when codes have no known cost. */
export const totalFromParts = (t: OfferTerms): OfferTerms =>
  t.scheme.codes > 0 && !(t.scheme.useRate > 0)
    ? t
    : { ...t, value: Math.min(Math.round(schemeCost(t.scheme)), MAX_TOTAL) };

/**
 * The cash to start from: the forecast, but never more than they asked for.
 * With no forecast it is what they asked for.
 */
export function suggestedCash(p: Proposal, forecast: number | null): number {
  const asked = askedCash(p);
  if (forecast === null) return asked ?? 0;
  return Math.min(Math.round(forecast), asked ?? MAX_TOTAL);
}

/** A code offer made into the kind they asked for: with cash beside it, or cash alone. */
export function withCashAsk(p: Proposal, t: OfferTerms, amount: number): OfferTerms {
  const { codes, cash } = pickedAsks(p.keyAsk);
  if (!cash) return t;
  return codes
    ? { ...t, value: Math.min(t.value + amount, MAX_TOTAL), scheme: withCash(t.scheme, amount) }
    : { ...t, value: amount, scheme: { ...withCash(t.scheme, amount), codes: 0 } };
}

/** Most codes the event can absorb: one per rider allowance per guest. */
export const maxCodes = (p: Proposal, perUser: number) => p.audienceSize * perUser;

export const rideAreaFor = (p: Proposal) => `Rides to or from ${p.location}`;
