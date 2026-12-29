import type { PartnerKind } from "@/types/proposal";
import type { AudienceSegment } from "@/shared/domain/partner";

/**
 * Partnerships Grab has already done, loaded from GET /api/past-deals.
 * The value estimate and the promo scheme both learn from these: what similar
 * events were given, and what share of their codes actually got used.
 */
export interface PastDeal {
  id: string;
  name: string;
  partnerKind: PartnerKind;
  guests: number;
  audience: AudienceSegment;
  visibility: string[];
  /** USD Grab committed. */
  valueGiven: number;
  scheme: { discountId: string; codes: number };
  /** Optional — not every partner reported back. */
  results?: { codesUsed: number; newUsers?: number; attendance?: number };
  /** Added from a signed deal's results rather than seeded. */
  fromPortal?: boolean;
}

/** Share of a deal's codes that got used, when it reported back. */
export const dealUseRate = (d: PastDeal): number | null =>
  d.results ? d.results.codesUsed / d.scheme.codes : null;
