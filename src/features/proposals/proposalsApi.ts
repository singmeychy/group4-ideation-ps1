import { api } from "@/shared/api/api";
import type { Role } from "@/features/auth/roles";
import type {
  AgreementSection,
  OfferTerms,
  PartnerKind,
  Proposal,
  Scores,
  SponsorTier,
} from "@/types/proposal";

/** What the form collects; the API fills in the rest. */
export type NewProposal = Omit<
  Proposal,
  "id" | "attachment" | "status" | "history" | "submittedAt" | "isMine"
>;

/** The whole queue for staff, their own proposals for an organizer. */
export async function fetchProposals(role: Role): Promise<Proposal[]> {
  return api<Proposal[]>(role === "staff" ? "/proposals" : "/proposals/mine");
}

/* ------------------------------------------------------------------ AI
 * The backend passes these through from the EventDesk AI service (Gemini).
 * The browser never talks to the AI service itself.
 */

export interface StoredUpload {
  id: string;
  name: string;
  size: number;
}

/** What the AI read from the PDF. Null means the PDF does not say — never a guess. */
export interface ProposalRead {
  documentLabel: string | null;
  eventName: string | null;
  partnerKind: PartnerKind | null;
  contactEmail: string | null;
  date: string | null;
  endDate: string | null;
  location: string | null;
  audienceType: string | null;
  audienceSize: number | null;
  keyAsk: string | null;
  codesNeeded: number | null;
  cashNeeded: number | null;
  supportTypes?: ("cash"|"in_kind"|"promo_codes"|"pickup")[] | null;
  audiences?: string[];
  inReturn: string | null;
  sponsorTier: SponsorTier | null;
  sponsorTierSuggested: boolean;
  visibility: string[];
  boothSpot: string | null;
  cadence: "first" | "yearly" | "quarterly" | "monthly" | null;
  summary: string;
  missing: string[];
}

/** Stores the deck. The id is what the AI reads and what submitting claims. */
export function uploadDeck(deck: File): Promise<StoredUpload> {
  const form = new FormData();
  form.append("file", deck);
  return api<StoredUpload>("/proposals/uploads", { method: "POST", body: form });
}

/**
 * Has the AI read an uploaded deck. Usually seconds, up to about two minutes.
 * Refusals arrive as ApiError: 400 a bad file, 422 not a proposal
 * (`code` NOT_A_PROPOSAL), 429 the AI is busy, 503 the AI is unavailable.
 */
export function readDeck(uploadId: string): Promise<ProposalRead> {
  return api<ProposalRead>(`/proposals/uploads/${encodeURIComponent(uploadId)}/extract`, {
    method: "POST",
  });
}

/**
 * Submits the proposal. Pass the `uploadId` the AI already read, so the same
 * file is claimed rather than uploaded twice; without one, the deck is
 * uploaded first.
 */
export async function submitProposal(
  input: NewProposal,
  deck: File,
  uploadId?: string
): Promise<Proposal> {
  const id = uploadId ?? (await uploadDeck(deck)).id;
  const saved = await api<Proposal>("/proposals", {
    method: "POST",
    body: { ...input, uploadId: id },
  });
  return saved;
}

/* ----------------------------------------------------------- Workflow */

const enc = encodeURIComponent;

const offerBody = (terms: OfferTerms) => ({
  value: Math.max(0, Math.round(terms.value)),
  scheme: {
    discountId: terms.scheme.discountId,
    cash: terms.scheme.cash ?? 0,
    avgDiscount: terms.scheme.avgDiscount,
    codes: Math.max(0, Math.round(terms.scheme.codes)),
    validFrom: terms.scheme.validFrom,
    validTo: terms.scheme.validTo,
    rideArea: terms.scheme.rideArea,
    perUser: Math.max(1, Math.round(terms.scheme.perUser)),
    useRate: terms.scheme.useRate,
  },
  asks: terms.asks,
  inKind: terms.inKind.map((i) => i.trim()).filter(Boolean),
});

export async function startReviewApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/review`, { method: "PATCH" });
}

export async function markDeckReadApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/deck-read`, { method: "PATCH" });
}

export async function setScoresApi(id: string, scores: Scores): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/scores`, {
      method: "PATCH",
      body: {
        audienceFit: Math.round(scores.audienceFit),
        ridePotential: Math.round(scores.ridePotential),
        visibility: Math.round(scores.visibility),
        mutualBenefit: Math.round(scores.mutualBenefit),
        longTerm: Math.round(scores.longTerm),
      },
    });
}

export async function declineProposalApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/decline`, { method: "PATCH" });
}

/**
 * The AI's draft of the reply to the organizer, for staff to edit. The
 * internal value goes along only because the route validates the full offer;
 * the backend never passes it to the AI.
 */
export async function draftOfferMessage(proposalId: string, terms: OfferTerms): Promise<string> {
  const { message } = await api<{ message: string }>(
    `/proposals/${enc(proposalId)}/offer/draft`,
    { method: "POST", body: offerBody(terms) }
  );
  return message;
}

export async function sendOfferApi(
  id: string,
  terms: OfferTerms,
  message: string,
  guests: number
): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer`, {
      method: "POST",
      body: { ...offerBody(terms), message, guests: guests || undefined },
    });
}

/** The guest count the offer is sized on, for every reviewer. Null is the proposal's own. */
export async function setOfferGuestsApi(id: string, guests: number | null): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer-guests`, {
    method: "PATCH",
    body: { guests },
  });
}

export async function acceptOfferApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer/accept`, { method: "PATCH" });
}

export async function counterOfferApi(
  id: string,
  changes: string[],
  message: string
): Promise<Proposal> {
  const list = changes.length ? changes : ["Other"];
  const text = message.trim() || list.join(", ");
  return await api<Proposal>(`/proposals/${enc(id)}/offer/counter`, {
      method: "POST",
      body: { changes: list, message: text },
    });
}

export async function submitForApprovalApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer/submit-for-approval`, { method: "PATCH" });
}

export async function approveOfferApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer/approve`, { method: "PATCH" });
}

export async function sendBackOfferApi(id: string, note: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/offer/send-back`, {
      method: "PATCH",
      body: { note: note.trim() || "Sent back by approver" },
    });
}

export async function generateAgreementApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/agreement`, { method: "POST" });
}

export async function editAgreementApi(
  id: string,
  sections: AgreementSection[]
): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/agreement`, {
      method: "PATCH",
      body: { sections },
    });
}

export async function markAgreementReviewedApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/agreement/reviewed`, { method: "PATCH" });
}

export async function sendAgreementApi(id: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/agreement/send`, { method: "PATCH" });
}

export async function signAgreementApi(id: string, signedBy: string): Promise<Proposal> {
  return await api<Proposal>(`/proposals/${enc(id)}/agreement/sign`, {
      method: "PATCH",
      body: { signedBy: signedBy.trim() },
    });
}

/** The agreement PDF staff prepared. The organizer signs this one. */
export function uploadAgreementApi(id: string, file: File): Promise<Proposal> {
  const form = new FormData();
  form.append("file", file);
  return api<Proposal>(`/proposals/${enc(id)}/agreement/file`, { method: "POST", body: form });
}

/** Grab's redemption report, read, checked and saved. `anyway` accepts another event's name. */
export function uploadReportApi(id: string, file: File, anyway: boolean): Promise<Proposal> {
  const form = new FormData();
  form.append("file", file);
  return api<Proposal>(`/proposals/${enc(id)}/report${anyway ? "?anyway=true" : ""}`, {
    method: "POST",
    body: form,
  });
}

/* ------------------------------------------------------------ Forecast */

/** One past event the forecast leaned on. */
export interface ForecastEvent {
  event_id: string;
  event_name: string;
  /** ISO date it was held, when known. */
  event_date: string | null;
  event_type: string;
  guests: number;
  audience: string[];
  booth: boolean;
  matches: { event_type: boolean; guest_band: boolean; audience: boolean; booth: boolean };
  match_count: number;
  total_discount_cost: number;
  codes_issued: number;
  codes_claimed: number;
  use_rate: number;
  /** Cost of one used code. */
  avg_discount: number;
  cost_per_guest: number;
}

export type Forecast =
  | {
      status: "ok";
      budget: number;
      range_low: number;
      range_high: number;
      /** How far either side of the budget the range goes, as a share. */
      range_pct: number;
      expected_guests: number;
      close_count: number;
      low_confidence: boolean;
      use_rate: number;
      avg_discount: number;
      suggested_codes: number;
      /** The number costed, and whether it was asked for or suggested. */
      codes: number;
      codes_source: "staff" | "suggested";
      /** For the number of codes sent, or the suggested one when none was. */
      expected_cost: number;
      expected_cost_low: number;
      expected_cost_high: number;
      closest_events: ForecastEvent[];
      explanation: string;
    }
  | { status: "not_enough_data"; events_available: number; needed: number }
  | { status: "missing_fields"; missing: string[] };

/** Every kind of code and the cash, from one reading of the past events. */
export interface Estimates {
  /** Changes when a past event does. */
  version: string;
  by: Record<"pct50" | "pct30" | "flat1" | "free5", Forecast>;
  cash: CashForecast;
}

/** One past event the cash forecast leaned on. */
export type CashEvent = Pick<
  ForecastEvent,
  "event_id" | "event_name" | "event_date" | "event_type" | "guests" | "matches" | "match_count"
> & {
  cash_requested: number;
  cash_paid: number;
  /** Paid ÷ asked, 0–1. */
  share: number;
};

export type CashForecast =
  | {
      status: "ok";
      /** The share of this ask, or with no amount asked, the average others were paid. */
      method: "share_of_ask" | "average_paid";
      cash_requested: number | null;
      /** Average share of their ask that similar events got, 0–1. */
      average_share: number;
      amount: number;
      /** At the lowest and the highest share. */
      range_low: number;
      range_high: number;
      close_count: number;
      low_confidence: boolean;
      closest_events: CashEvent[];
    }
  | { status: "not_enough_data"; events_available: number; needed: number }
  | { status: "missing_fields"; missing: string[] };

const query = (params: Record<string, string | number | undefined>) => {
  const set = Object.entries(params).filter(([, v]) => v !== undefined && v !== 0);
  return set.length ? `?${new URLSearchParams(set.map(([k, v]) => [k, String(v)]))}` : "";
};

export const fetchEstimates = (proposalId: string, guests: number, codes?: number) =>
  api<Estimates>(`/proposals/${enc(proposalId)}/estimates${query({ guests, codes })}`);

/** The version of the past events now, to compare with a forecast's. */
export const fetchForecastVersion = () => api<{ version: string }>("/forecast/version");

/** The closest fixed event type for one described as Other, or "other". */
export function matchKindApi(description: string): Promise<{ partnerKind: PartnerKind }> {
  return api<{ partnerKind: PartnerKind }>("/proposals/match-kind", {
    method: "POST",
    body: { description },
  });
}
