import { api } from "@/shared/api/api";
import type { PastDeal } from "@/data/pastDeals";
import type { ScoringConfig } from "@/shared/domain/scoring";

/** Staff-owned criteria weights for the value estimate. */
export function fetchScoring(): Promise<ScoringConfig> {
  return api<ScoringConfig>("/scoring");
}

/** Saves new criteria weights. Must total 1 (100%). */
export function saveScoring(scoring: ScoringConfig): Promise<ScoringConfig> {
  return api<ScoringConfig>("/scoring", {
    method: "PUT",
    body: scoring.weights,
  });
}

/** Historical partnerships the estimates learn from. */
export function fetchPastDeals(): Promise<PastDeal[]> {
  return api<PastDeal[]>("/past-deals");
}
