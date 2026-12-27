/**
 * EventDesk forecast. Line-by-line port of forecast/model.py: KNN (K = 3,
 * Hamming distance on 4 attributes), no weights, no training.
 */

export const EVENT_TYPES = ["career-fair", "school", "festival", "corporate", "kol", "wedding", "other"] as const;
export const AUDIENCES = ["students", "young-pro", "business", "families", "mixed"] as const;
export const CODE_TYPES = ["pct50", "pct30"] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type Audience = (typeof AUDIENCES)[number];
export type CodeType = (typeof CODE_TYPES)[number];

export interface ForecastInput {
  event_type: EventType;
  expected_guests: number;
  audience: Audience[];
  booth: boolean;
  code_type: CodeType;
}

export interface PastEvent {
  event_id: string;
  event_name: string;
  event_type: EventType;
  guests: number;
  audience: Audience[];
  booth: boolean;
  code_type: CodeType;
  codes_issued: number;
  codes_claimed: number;
  total_discount_cost: number;
}

export const K = 3;
const FEATURES = 4;
const CLOSE_MIN_MATCHES = 3;

export type GuestBand = "under 100" | "100-299" | "300-999" | "1000+";

export function guestBand(guests: number): GuestBand {
  if (guests < 100) return "under 100";
  if (guests < 300) return "100-299";
  if (guests < 1000) return "300-999";
  return "1000+";
}

export interface Matches {
  event_type: boolean;
  guest_band: boolean;
  audience: boolean;
  booth: boolean;
}

export function matchDetails(p: ForecastInput, e: PastEvent): Matches {
  return {
    event_type: p.event_type === e.event_type,
    guest_band: guestBand(p.expected_guests) === guestBand(e.guests),
    audience: p.audience.some((a) => e.audience.includes(a)),
    booth: p.booth === e.booth,
  };
}

export interface Scored {
  event: PastEvent;
  matches: Matches;
  matchCount: number;
  distance: number;
}

/** Every same-code-type event, closest first. Ties: guest gap, then event_id. */
export function rankEvents(p: ForecastInput, history: PastEvent[]): Scored[] {
  return history
    .filter((e) => e.code_type === p.code_type)
    .map((event) => {
      const matches = matchDetails(p, event);
      const matchCount = Object.values(matches).filter(Boolean).length;
      return { event, matches, matchCount, distance: FEATURES - matchCount };
    })
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        Math.abs(a.event.guests - p.expected_guests) - Math.abs(b.event.guests - p.expected_guests) ||
        (a.event.event_id < b.event.event_id ? -1 : a.event.event_id > b.event.event_id ? 1 : 0),
    );
}

/** Nearest $10, halves round up. */
export function roundTo10(x: number): number {
  return Math.floor(x / 10 + 0.5) * 10;
}

export function rangePct(closeCount: number): number {
  if (closeCount === 3) return 0.2;
  if (closeCount >= 1) return 0.3;
  return 0.4;
}

export function budgetRange(value: number, closeCount: number) {
  const pct = rangePct(closeCount);
  return { low: roundTo10(value * (1 - pct)), high: roundTo10(value * (1 + pct)), pct };
}

export function expectedCost(codes: number, useRate: number, avgDiscount: number): number {
  return codes * useRate * avgDiscount;
}

export function costForecast(codes: number, useRate: number, avgDiscount: number, closeCount: number) {
  const cost = expectedCost(codes, useRate, avgDiscount);
  return { codes, expectedCost: cost, ...budgetRange(cost, closeCount), lowConfidence: closeCount === 0 };
}

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

export interface Neighbour extends Scored {
  close: boolean;
  costPerGuest: number;
  useRate: number;
  avgDiscount: number;
}

export type ForecastResult =
  | { status: "not_enough_data"; codeType: CodeType; available: number; needed: number }
  | {
      status: "ok";
      codeType: CodeType;
      expectedGuests: number;
      budget: number;
      budgetLow: number;
      budgetHigh: number;
      rangePct: number;
      closeCount: number;
      lowConfidence: boolean;
      useRate: number;
      avgDiscount: number;
      suggestedCodes: number;
      neighbours: Neighbour[];
      /** The events just outside the top 3, for context only. */
      runnersUp: Scored[];
    };

export function forecast(p: ForecastInput, history: PastEvent[], k = K): ForecastResult {
  const ranked = rankEvents(p, history);
  if (ranked.length < k) return { status: "not_enough_data", codeType: p.code_type, available: ranked.length, needed: k };

  const neighbours: Neighbour[] = ranked.slice(0, k).map((s) => ({
    ...s,
    close: s.matchCount >= CLOSE_MIN_MATCHES,
    costPerGuest: s.event.total_discount_cost / s.event.guests,
    useRate: s.event.codes_claimed / s.event.codes_issued,
    avgDiscount: s.event.total_discount_cost / s.event.codes_claimed,
  }));
  const budget = mean(neighbours.map((n) => n.costPerGuest)) * p.expected_guests;
  const closeCount = neighbours.filter((n) => n.close).length;
  const { low, high, pct } = budgetRange(budget, closeCount);
  const useRate = mean(neighbours.map((n) => n.useRate));
  const avgDiscount = mean(neighbours.map((n) => n.avgDiscount));
  return {
    status: "ok",
    codeType: p.code_type,
    expectedGuests: p.expected_guests,
    budget,
    budgetLow: low,
    budgetHigh: high,
    rangePct: pct,
    closeCount,
    lowConfidence: closeCount === 0,
    useRate,
    avgDiscount,
    suggestedCodes: Math.floor(budget / (useRate * avgDiscount)),
    neighbours,
    runnersUp: ranked.slice(k, k + 2),
  };
}
