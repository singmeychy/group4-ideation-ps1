import { api, apiBlob } from "@/shared/api/api";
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

/** The API has no route that serves the deck yet, so there is no link to show. */
const withoutDeckLink = (p: Proposal): Proposal => ({
  ...p,
  attachment: { name: p.attachment.name, size: p.attachment.size },
});

/** The whole queue for staff, their own proposals for an organizer. */
export async function fetchProposals(role: Role): Promise<Proposal[]> {
  const rows = await api<Proposal[]>(role === "staff" ? "/proposals" : "/proposals/mine");
  return rows.map(withoutDeckLink);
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
  return withoutDeckLink(saved);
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
  return withoutDeckLink(await api<Proposal>(`/proposals/${enc(id)}/review`, { method: "PATCH" }));
}

export async function markDeckReadApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/deck-read`, { method: "PATCH" })
  );
}

export async function setScoresApi(id: string, scores: Scores): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/scores`, {
      method: "PATCH",
      body: {
        audienceFit: Math.round(scores.audienceFit),
        ridePotential: Math.round(scores.ridePotential),
        visibility: Math.round(scores.visibility),
        mutualBenefit: Math.round(scores.mutualBenefit),
        longTerm: Math.round(scores.longTerm),
      },
    })
  );
}

export async function declineProposalApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/decline`, { method: "PATCH" })
  );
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
  message: string
): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer`, {
      method: "POST",
      body: { ...offerBody(terms), message },
    })
  );
}

export async function acceptOfferApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer/accept`, { method: "PATCH" })
  );
}

export async function counterOfferApi(
  id: string,
  changes: string[],
  message: string
): Promise<Proposal> {
  const list = changes.length ? changes : ["Other"];
  const text = message.trim() || list.join(", ");
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer/counter`, {
      method: "POST",
      body: { changes: list, message: text },
    })
  );
}

export async function submitForApprovalApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer/submit-for-approval`, { method: "PATCH" })
  );
}

export async function approveOfferApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer/approve`, { method: "PATCH" })
  );
}

export async function sendBackOfferApi(id: string, note: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/offer/send-back`, {
      method: "PATCH",
      body: { note: note.trim() || "Sent back by approver" },
    })
  );
}

export async function generateAgreementApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/agreement`, { method: "POST" })
  );
}

export async function editAgreementApi(
  id: string,
  sections: AgreementSection[]
): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/agreement`, {
      method: "PATCH",
      body: { sections },
    })
  );
}

export async function markAgreementReviewedApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/agreement/reviewed`, { method: "PATCH" })
  );
}

export async function sendAgreementApi(id: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/agreement/send`, { method: "PATCH" })
  );
}

export async function signAgreementApi(id: string, signedBy: string): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/agreement/sign`, {
      method: "PATCH",
      body: { signedBy: signedBy.trim() },
    })
  );
}

export interface ReportRead {
  eventName: string | null;
  rows: {
    label: string;
    percentOff: number | null;
    capUsd: number | null;
    issued: number | null;
    claimed: number | null;
    totalDiscountCost: number | null;
  }[];
  totals: {
    issued: number | null;
    claimed: number | null;
    totalDiscountCost: number | null;
  };
  newRiders: number | null;
}

export async function saveResultsApi(
  id: string,
  results: {
    attendance: number;
    codesUsed: number;
    newUsers: number;
    totalDiscountCost?: number;
  }
): Promise<Proposal> {
  return withoutDeckLink(
    await api<Proposal>(`/proposals/${enc(id)}/results`, {
      method: "PATCH",
      body: {
        attendance: Math.max(0, Math.round(results.attendance)),
        codesUsed: Math.max(0, Math.round(results.codesUsed)),
        newUsers: Math.max(0, Math.round(results.newUsers)),
        ...(results.totalDiscountCost !== undefined
          ? { totalDiscountCost: Math.max(0, results.totalDiscountCost) }
          : {}),
      },
    })
  );
}

export function readReportApi(id: string, file: File): Promise<ReportRead> {
  const form = new FormData();
  form.append("file", file);
  return api<ReportRead>(`/proposals/${enc(id)}/report`, {
    method: "POST",
    body: form,
  });
}

/** Downloads the proposal's PDF deck and opens it in a new browser tab. */
export async function openDeck(proposalId: string): Promise<void> {
  const blob = await apiBlob(`/proposals/${enc(proposalId)}/deck`);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  // Give the new tab plenty of time to load the PDF before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface ClosestEvent {
  event_id: string;
  event_name: string;
  event_type: PartnerKind;
  guests: number;
  audience: string[];
  booth: boolean;
  matches: { event_type: boolean; guest_band: boolean; audience: boolean; booth: boolean };
  match_count: number;
  codes_issued: number;
  codes_claimed: number;
  total_discount_cost: number;
  use_rate: number;
  avg_discount: number;
}

export type Forecast =
  | {
      status: "ok";
      codes: number;
      codes_source: "staff" | "suggested";
      expected_cost: number;
      expected_cost_low: number;
      expected_cost_high: number;
      budget: number;
      range_low: number;
      range_high: number;
      range_pct: number;
      suggested_codes: number;
      use_rate: number;
      avg_discount: number;
      close_count: number;
      low_confidence: boolean;
      closest_events: ClosestEvent[];
      explanation: string;
    }
  | { status: "missing_fields"; missing: string[]; message: string }
  | { status: "not_enough_data"; events_available: number; needed: number; message: string };

export type Budget = {
  status: "ok"; suggested: number; lower: number; upper: number; cost_per_guest: number;
  range_pct: number; close_count: number;
  closest_events: (Pick<ClosestEvent,"event_id"|"event_name"|"guests"|"match_count"|"matches"|"total_discount_cost"> & {
    cash_paid:number; total_sponsorship_cost:number; cost_per_guest:number;
  })[];
};

export type Sponsorship = {
  budget: Budget | {status:"not_enough_data";events_available:number};
  promo_options: Record<string,Forecast>;
  history_source:string;
};

export const fetchSponsorship = (proposal:object) =>
  api<Sponsorship>("/forecast/sponsorship", {method:"POST",body:{
    proposal, use_demo_history:true, include_promo_options:true
  }});

export function matchKindApi(description: string): Promise<{ partnerKind: PartnerKind }> {
  return api<{ partnerKind: PartnerKind }>("/proposals/match-kind", {
    method: "POST",
    body: { description },
  });
}
