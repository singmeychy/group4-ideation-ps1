import type { Proposal, Scores } from "../types/proposal";
import { BOOTH_SPOTS, CADENCES, PARTNER_KINDS, codeValue } from "./partner";

export const WEIGHTS: Record<keyof Scores, number> = {
  audienceFit: 0.3,
  ridePotential: 0.25,
  visibility: 0.2,
  mutualBenefit: 0.15,
  longTerm: 0.1,
};

export function totalScore(scores: Scores): number {
  const sum = (Object.keys(WEIGHTS) as (keyof Scores)[]).reduce(
    (acc, key) => acc + scores[key] * WEIGHTS[key],
    0
  );
  return Math.round(sum);
}

export function fitLabel(score: number): string {
  if (score >= 80) return "Strong fit";
  if (score >= 65) return "Good fit";
  return "Needs review";
}

const cap = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * Scores the five things the partnership team actually weighs, each one
 * driven by an answer the organizer gave rather than guessed from prose.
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

export const SCORE_LABELS: Record<keyof Scores, string> = {
  audienceFit: "Audience fit",
  ridePotential: "Ride potential",
  visibility: "Brand visibility",
  mutualBenefit: "Mutual benefit",
  longTerm: "Long-term potential",
};

export interface Insight {
  kind: "strength" | "concern";
  text: string;
}

/**
 * Turns the weighted scores into plain English, so a reviewer sees *why*
 * a proposal scored the way it did without reading five bar charts.
 */
export function scoreInsights(scores: Scores): Insight[] {
  const keys = Object.keys(SCORE_LABELS) as (keyof Scores)[];
  const strengths = keys
    .filter((k) => scores[k] >= 75)
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, 2)
    .map<Insight>((k) => ({
      kind: "strength",
      text: `${SCORE_LABELS[k]} is strong (${scores[k]})`,
    }));

  const concerns = keys
    .filter((k) => scores[k] < 60)
    .sort((a, b) => scores[a] - scores[b])
    .slice(0, 2)
    .map<Insight>((k) => ({
      kind: "concern",
      text: `${SCORE_LABELS[k]} is low (${scores[k]})`,
    }));

  if (strengths.length === 0 && concerns.length === 0) {
    return [{ kind: "strength", text: "Scores are moderate across the board" }];
  }
  return [...strengths, ...concerns];
}

/** The action the tool suggests — the reviewer still decides. */
export function recommendation(total: number): string {
  if (total >= 80) return "Recommended: approve";
  if (total >= 65) return "Recommended: negotiate the details";
  return "Recommended: decline or ask for more";
}
