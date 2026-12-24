import type { PartnerKind, Proposal, Scores } from "@/types/proposal";
import { dealUseRate, type PastDeal } from "@/data/pastDeals";
import { SEGMENT_LABELS, audienceSegment, type AudienceSegment } from "@/shared/domain/partner";
import { scoresOf, totalScore, SCORE_LABELS } from "@/shared/domain/score";
import { DEFAULT_SCORING, WEIGHT_KEYS, type ScoringConfig } from "@/shared/domain/scoring";

/**
 * How much a proposal merits, in dollars. Two inputs:
 *
 * 1. What similar past deals were given per guest (nearest neighbours on
 *    event kind, guest count, audience and visibility).
 * 2. The five weighted criteria, which nudge that up or down by up to ~30%.
 *
 * It estimates; it never decides. Staff set the final value in the offer.
 */

export type Sign = "+" | "−" | "·";

export interface Reason {
  key: keyof Scores;
  label: string;
  text: string;
  sign: Sign;
}

export interface SimilarDeal {
  deal: PastDeal;
  /** 0–1, how alike the deal is to this proposal. */
  similarity: number;
}

export interface ValueEstimate {
  low: number;
  mid: number;
  high: number;
  /** One plain line per criterion. */
  reasons: Reason[];
  /** The three most similar past deals. */
  similar: SimilarDeal[];
  /** Weighted criteria 0–100: an internal input, never shown as a score. */
  merit: number;
  /** Past deals close enough to lean on — drives how wide the range is. */
  closeMatches: number;
}

/* ------------------------------------------------------------ Similarity */

/** Under 100, 100–300, 300–1,000, 1,000+ — the bands the form asks in. */
export const sizeBand = (guests: number) => [100, 300, 1000].filter((b) => guests >= b).length;

const RELATED_KINDS: [PartnerKind, PartnerKind][] = [
  ["career-fair", "school"],
  ["career-fair", "corporate"],
  ["festival", "kol"],
  ["kol", "wedding"],
  ["festival", "other"],
  ["corporate", "other"],
  ["wedding", "other"],
];

const RELATED_AUDIENCES: [AudienceSegment, AudienceSegment][] = [
  ["students", "young-pro"],
  ["young-pro", "business"],
  ["families", "mixed"],
];

function related<T>(pairs: [T, T][], a: T, b: T): boolean {
  return pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export function similarity(p: Proposal, d: PastDeal): number {
  const kind =
    p.partnerKind === d.partnerKind ? 1 : related(RELATED_KINDS, p.partnerKind, d.partnerKind) ? 0.5 : 0;
  const size = 1 - Math.abs(sizeBand(p.audienceSize) - sizeBand(d.guests)) / 3;
  const segment = audienceSegment(p);
  const audience =
    segment === d.audience ? 1 : related(RELATED_AUDIENCES, segment, d.audience) ? 0.5 : 0;
  const union = new Set([...p.visibility, ...d.visibility]).size;
  const shared = p.visibility.filter((v) => d.visibility.includes(v)).length;
  const visibility = union === 0 ? 0 : shared / union;
  return kind * 0.45 + size * 0.3 + audience * 0.15 + visibility * 0.1;
}

function rank(p: Proposal, deals: PastDeal[]): SimilarDeal[] {
  return deals
    .map((deal) => ({ deal, similarity: similarity(p, deal) }))
    .sort((a, b) => b.similarity - a.similarity);
}

/** Similarity-weighted average; a zero match still counts a little. */
function weighted(rows: SimilarDeal[], value: (d: PastDeal) => number): number {
  const total = rows.reduce((n, r) => n + Math.max(r.similarity, 0.05), 0);
  return rows.reduce((n, r) => n + Math.max(r.similarity, 0.05) * value(r.deal), 0) / total;
}

/* --------------------------------------------------------------- Use rate */

export interface UseRate {
  rate: number;
  /** The reported deals it was learned from. */
  basedOn: SimilarDeal[];
}

/**
 * The share of codes guests will actually use, from the most similar past
 * deals that reported results. Deals without results cannot teach this.
 */
export function expectedUseRate(p: Proposal, deals: PastDeal[]): UseRate {
  const basedOn = rank(p, deals.filter((d) => d.results)).slice(0, 3);
  if (basedOn.length === 0) return { rate: 0.45, basedOn };
  return { rate: weighted(basedOn, (d) => dealUseRate(d) ?? 0), basedOn };
}

/* ------------------------------------------------------------------ Value */

const round10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function meritValue(
  p: Proposal,
  deals: PastDeal[],
  cfg: ScoringConfig = DEFAULT_SCORING
): ValueEstimate {
  const ranked = rank(p, deals);
  const similar = ranked.slice(0, 3);
  const perGuest = similar.length
    ? weighted(similar, (d) => d.valueGiven / Math.max(1, d.guests))
    : 0.25;

  const scores = scoresOf(p);
  const merit = totalScore(scores, cfg);
  // A proposal stronger than the typical deal earns more per guest, and a
  // weaker one less — capped so the criteria cannot swamp the history.
  const lift = clamp(1 + (merit - 65) / 100, 0.75, 1.3);
  const mid = Math.max(30, round10(p.audienceSize * perGuest * lift));

  // Fewer close precedents, wider range: the estimate admits what it lacks.
  const closeMatches = ranked.filter((r) => r.similarity >= 0.75).length;
  const spread = closeMatches >= 3 ? 0.2 : closeMatches >= 1 ? 0.3 : 0.4;

  return {
    low: round10(mid * (1 - spread)),
    mid,
    high: round10(mid * (1 + spread)),
    reasons: WEIGHT_KEYS.map((key) => reasonFor(key, scores[key], p)),
    similar,
    merit,
    closeMatches,
  };
}

/* ---------------------------------------------------------------- Reasons */

function reasonFor(key: keyof Scores, score: number, p: Proposal): Reason {
  const sign: Sign = score >= 75 ? "+" : score < 60 ? "−" : "·";
  const segment = SEGMENT_LABELS[audienceSegment(p)];
  const guests = p.audienceSize.toLocaleString();
  let text: string;

  switch (key) {
    case "audienceFit":
      text =
        sign === "+"
          ? `${segment} = core long-term riders`
          : sign === "−"
            ? `${segment} ride Grab less often`
            : `${segment} — some overlap with Grab riders`;
      break;
    case "ridePotential":
      text =
        sign === "+"
          ? `${guests} guests heading to one venue`
          : sign === "−"
            ? "Small crowd or short trips — few rides"
            : `${guests} guests — steady ride demand`;
      break;
    case "visibility": {
      const booth = p.visibility.includes("booth");
      const others = p.visibility.length - (booth ? 1 : 0);
      if (!booth) {
        text = others
          ? `No booth offered — ${others} other placement${others === 1 ? "" : "s"}`
          : "No booth or placements offered";
      } else if (p.boothSpot === "Entrance") {
        text = `Booth at the entrance${others ? ` + ${others} more placement${others === 1 ? "" : "s"}` : ""}`;
      } else {
        text =
          p.boothSpot && p.boothSpot !== "Not decided yet"
            ? `Booth offered, in the ${p.boothSpot.toLowerCase()}`
            : "Booth offered, spot not fixed";
      }
      break;
    }
    case "mutualBenefit":
      text =
        sign === "+"
          ? "Generous reach for what they ask"
          : sign === "−"
            ? "Big ask for what Grab gets back"
            : "Fair trade for the ask";
      break;
    case "longTerm":
      text =
        p.cadence === "first"
          ? "First event — no track record yet"
          : p.cadence === "yearly"
            ? "Runs every year — the next one can be locked in"
            : "Runs every few months — likely repeat partner";
      break;
  }

  return { key, label: SCORE_LABELS[key], text, sign };
}
