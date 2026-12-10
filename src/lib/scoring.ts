import type { Scores } from "../types/proposal";

/**
 * The model the partnership team runs on. Every number here is a policy
 * decision, not a fact, so an admin owns it: how much each criterion counts,
 * where the verdict bands fall, and which asks go in which review lane.
 * The shipped values are a starting point.
 */
export interface ScoringConfig {
  /** Share of the total each criterion carries. Must add up to 1. */
  weights: Record<keyof Scores, number>;
  /** At or above this, the tool recommends approving. */
  strongFit: number;
  /** At or above this it recommends negotiating; below it, declining. */
  goodFit: number;
  /** Fast track: small asks that should clear the same day. */
  fastMaxCodes: number;
  fastMaxAudience: number;
  /** Strategic: large commitments that need sign-off. */
  strategicMinCodes: number;
  strategicMinAudience: number;
}

export const DEFAULT_SCORING: ScoringConfig = {
  weights: {
    audienceFit: 0.3,
    ridePotential: 0.25,
    visibility: 0.2,
    mutualBenefit: 0.15,
    longTerm: 0.1,
  },
  strongFit: 80,
  goodFit: 65,
  fastMaxCodes: 150,
  fastMaxAudience: 600,
  strategicMinCodes: 500,
  strategicMinAudience: 2000,
};

export const WEIGHT_KEYS = Object.keys(DEFAULT_SCORING.weights) as (keyof Scores)[];

/** Editing happens in whole percents; the model works in fractions. */
export const weightPercents = (c: ScoringConfig): Record<keyof Scores, number> =>
  Object.fromEntries(
    WEIGHT_KEYS.map((k) => [k, Math.round(c.weights[k] * 100)])
  ) as Record<keyof Scores, number>;

export const percentTotal = (p: Record<keyof Scores, number>) =>
  WEIGHT_KEYS.reduce((n, k) => n + (p[k] || 0), 0);

/**
 * Everything wrong with a draft, in the order an admin would fix it. An empty
 * list means it is safe to save — a model that does not add up, or whose
 * bands overlap, would silently mis-rank every proposal in the queue.
 */
export function scoringErrors(
  c: ScoringConfig,
  percents: Record<keyof Scores, number>
): string[] {
  const errors: string[] = [];
  const total = percentTotal(percents);
  if (total !== 100) {
    errors.push(`Weights add up to ${total}% — they must total 100%.`);
  }
  if (c.goodFit >= c.strongFit) {
    errors.push("The approve band must start above the negotiate band.");
  }
  if (c.strongFit > 100 || c.goodFit < 1) {
    errors.push("Bands must sit between 1 and 100.");
  }
  if (c.fastMaxCodes >= c.strategicMinCodes) {
    errors.push("Fast-track codes must stay below the strategic threshold.");
  }
  if (c.fastMaxAudience >= c.strategicMinAudience) {
    errors.push("Fast-track guests must stay below the strategic threshold.");
  }
  return errors;
}

/** Turns edited percents back into the fractions the model uses. */
export function withPercents(
  c: ScoringConfig,
  percents: Record<keyof Scores, number>
): ScoringConfig {
  return {
    ...c,
    weights: Object.fromEntries(
      WEIGHT_KEYS.map((k) => [k, (percents[k] || 0) / 100])
    ) as Record<keyof Scores, number>,
  };
}

export const sameScoring = (a: ScoringConfig, b: ScoringConfig) =>
  JSON.stringify(a) === JSON.stringify(b);
