import type { Proposal, Scores } from "@/types/proposal";
import { BOOTH_SPOTS, CADENCES, PARTNER_KINDS, codeValue } from "@/shared/domain/partner";
import { WEIGHT_KEYS, type ScoringConfig } from "@/shared/domain/scoring";

/**
 * The five criteria the partnership team weighs. They are never shown as a
 * headline score or a verdict — they are inputs to the value estimate
 * (lib/valuation.ts), which turns them into dollars and plain reasons.
 */
export function totalScore(scores: Scores, cfg: ScoringConfig): number {
  const sum = WEIGHT_KEYS.reduce(
    (acc, key) => acc + scores[key] * cfg.weights[key],
    0
  );
  return Math.round(sum);
}

const cap = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * Rates each criterion 0–100 from an answer the organizer gave, rather than
 * guessing from prose.
 */
export function estimateScores(p: Proposal): Scores {
  const kind = PARTNER_KINDS[p.partnerKind];
  const audience = p.audienceType.toLowerCase();
  // Gen Z riders stay with Grab the longest, so they lift the fit hardest.
  const genZ = /(student|university|school|young professional|gen z)/.test(audience);
  const families = /(family|families|tourist)/.test(audience);

  const booth = p.visibility.includes("booth");
  const boothReach = booth ? (BOOTH_SPOTS[p.boothSpot ?? ""] ?? 55) : 0;
  // Breadth of exposure, plus a bonus for a booth guests cannot miss.
  const visibility = cap(
    p.visibility.length * 14 + boothReach * 0.3 + (p.visibility.includes("logo") ? 8 : 0)
  );

  // What Grab gives against what Grab gets: a balanced trade scores highest.
  const give = codeValue(p.codesNeeded);
  const get = visibility * 12 + p.audienceSize * 1.5;
  const balance = give === 0 ? 70 : cap((get / give) * 55);

  return {
    audienceFit: cap(kind.fit + (genZ ? 10 : 0) - (families ? 10 : 0)),
    ridePotential: cap(
      kind.ride +
        (p.audienceSize >= 1000 ? 10 : p.audienceSize >= 500 ? 5 : -5) +
        (/promo/i.test(p.keyAsk) ? 5 : 0)
    ),
    visibility,
    mutualBenefit: balance,
    longTerm: cap(CADENCES[p.cadence].score + (kind.fit >= 85 ? 5 : 0)),
  };
}

/** Scores as the AI read them, or a fresh read for a proposal just in. */
export const scoresOf = (p: Proposal): Scores => p.scores ?? estimateScores(p);

export const SCORE_LABELS: Record<keyof Scores, string> = {
  audienceFit: "Audience fit",
  ridePotential: "Ride potential",
  visibility: "Brand visibility",
  mutualBenefit: "Mutual benefit",
  longTerm: "Long-term potential",
};
