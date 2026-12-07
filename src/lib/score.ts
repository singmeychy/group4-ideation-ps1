import type { Proposal, Scores } from "../types/proposal";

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

export function estimateScores(p: Proposal): Scores {
  const text = `${p.eventName} ${p.audienceType}`.toLowerCase();
  const young = /(student|university|school|youth|gen z|campus|college)/.test(text);
  const rideEvent = /(career|fair|open day|conference|forum|expo|festival)/.test(text);
  const promoAsk = /promo/i.test(p.keyAsk);

  return {
    audienceFit: cap(young ? 85 : 50),
    ridePotential: cap((rideEvent ? 75 : 55) + (p.audienceSize >= 500 ? 10 : 0)),
    visibility: cap(30 + p.visibility.length * 15),
    mutualBenefit: cap(40 + p.visibility.length * 8 + (promoAsk ? 15 : 0)),
    longTerm: cap(50 + (p.audienceSize >= 500 ? 10 : 0)),
  };
}