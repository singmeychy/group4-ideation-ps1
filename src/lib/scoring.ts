import type { Scores } from "../types/proposal";

/**
 * How much each criterion counts towards the value estimate. These are a
 * policy choice, not a fact, so an admin owns them. The shipped values are
 * starting weights, to be replaced as real results come in.
 */
export interface ScoringConfig {
  /** Share of the total each criterion carries. Must add up to 1. */
  weights: Record<keyof Scores, number>;
}

export const DEFAULT_SCORING: ScoringConfig = {
  weights: {
    audienceFit: 0.3,
    ridePotential: 0.25,
    visibility: 0.2,
    mutualBenefit: 0.15,
    longTerm: 0.1,
  },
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
 * What is wrong with a draft. Weights that do not add up would quietly
 * inflate or deflate every estimate in the queue.
 */
export function scoringErrors(percents: Record<keyof Scores, number>): string[] {
  const total = percentTotal(percents);
  return total === 100 ? [] : [`Weights add up to ${total}% — they must total 100%.`];
}

/** Turns edited percents back into the fractions the model uses. */
export function withPercents(percents: Record<keyof Scores, number>): ScoringConfig {
  return {
    weights: Object.fromEntries(
      WEIGHT_KEYS.map((k) => [k, (percents[k] || 0) / 100])
    ) as Record<keyof Scores, number>,
  };
}

export const sameScoring = (a: ScoringConfig, b: ScoringConfig) =>
  JSON.stringify(a) === JSON.stringify(b);
