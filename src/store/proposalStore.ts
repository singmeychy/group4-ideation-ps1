import { createContext, useContext, type Dispatch } from "react";
import type {
  Agreement,
  AgreementSection,
  Attachment,
  OfferTerms,
  Proposal,
  ProposalStatus,
  Results,
  Scores,
} from "@/types/proposal";
import type { Message, Sender } from "@/types/message";
import { DEFAULT_SCORING, type ScoringConfig } from "@/shared/domain/scoring";
import type { PastDeal } from "@/data/pastDeals";
import { audienceSegment } from "@/shared/domain/partner";

const now = Date.now();
export const mockMessages: Message[] = [
  {
    id: "m0",
    proposalId: "general",
    from: "staff",
    text: "Questions about partnering with Grab for your event? Ask here and the partnership team will reply.",
    time: now - 1000 * 60 * 60 * 24,
  },
  {
    id: "m1",
    proposalId: "p1",
    from: "staff",
    text: "Thanks for your proposal. Could you share the expected attendee count per day?",
    time: now - 1000 * 60 * 60 * 3,
  },
  {
    id: "m2",
    proposalId: "p1",
    from: "organizer",
    text: "About 1,200 across two days, mostly final-year students.",
    time: now - 1000 * 60 * 60 * 2,
  },
];

interface State {
  proposals: Proposal[];
  messages: Message[];
  /** Criteria weights for the value estimate — admin-owned, not hard-coded. */
  scoring: ScoringConfig;
  /** What the estimates learn from. Results entered on signed deals join it. */
  pastDeals: PastDeal[];
  /** Monthly partnership budget in USD, for the budget preview. */
  budget: number;
}

type Action =
  | { type: "add"; proposal: Proposal }
  | { type: "setStatus"; id: string; status: ProposalStatus }
  | { type: "setScores"; id: string; scores: Scores }
  | { type: "sendMessage"; proposalId: string; from: Sender; text: string }
  | { type: "markDeckRead"; id: string }
  | { type: "setScoring"; scoring: ScoringConfig }
  /** A reviewer opened a fresh proposal. */
  | { type: "startReview"; id: string }
  | { type: "sendOffer"; id: string; terms: OfferTerms; message: string }
  /** Organizer side. */
  | { type: "acceptOffer"; id: string }
  | { type: "counterOffer"; id: string; changes: string[]; message: string }
  /** Internal approval — never visible to the organizer. */
  | { type: "approve"; id: string; agreement: Agreement }
  | { type: "sendBack"; id: string; note: string }
  | { type: "editAgreement"; id: string; sections: AgreementSection[] }
  | { type: "markAgreementReviewed"; id: string }
  | { type: "attachAgreement"; id: string; file: Attachment }
  | { type: "sendAgreement"; id: string }
  | { type: "signAgreement"; id: string; name: string }
  | { type: "saveResults"; id: string; results: Omit<Results, "enteredAt"> }
  | { type: "setBudget"; budget: number };

/** Moves a proposal on and remembers when, for the timeline and the KPIs. */
function stamp(p: Proposal, status: ProposalStatus, at = Date.now()): Proposal {
  return { ...p, status, history: [...p.history, { status, at }] };
}

function update(state: State, id: string, fn: (p: Proposal) => Proposal): State {
  return {
    ...state,
    proposals: state.proposals.map((p) => (p.id === id ? fn(p) : p)),
  };
}

function message(proposalId: string, from: Sender, text: string): Message {
  return {
    id: `m${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    proposalId,
    from,
    text,
    time: Date.now(),
  };
}

/** A signed deal's results, in the shape the estimates learn from. */
export function dealFromResults(p: Proposal, results: Omit<Results, "enteredAt">): PastDeal {
  return {
    id: `d-${p.id}`,
    name: p.eventName,
    partnerKind: p.partnerKind,
    guests: results.attendance || p.audienceSize,
    audience: audienceSegment(p),
    visibility: p.visibility,
    valueGiven: p.offer?.value ?? 0,
    scheme: {
      discountId: p.offer?.scheme.discountId ?? "pct30",
      codes: Math.max(1, p.offer?.scheme.codes ?? results.codesUsed),
    },
    results: {
      codesUsed: results.codesUsed,
      newUsers: results.newUsers,
      attendance: results.attendance,
    },
    fromPortal: true,
  };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "add":
      return { ...state, proposals: [action.proposal, ...state.proposals] };

    case "setStatus":
      return update(state, action.id, (p) => stamp(p, action.status));

    case "startReview":
      return update(state, action.id, (p) =>
        p.status === "submitted" ? stamp(p, "in_review") : p
      );

    case "setScores":
      return update(state, action.id, (p) => ({ ...p, scores: action.scores }));

    case "setScoring":
      return { ...state, scoring: action.scoring };

    case "markDeckRead":
      return update(state, action.id, (p) =>
        p.deckReadAt ? p : { ...p, deckReadAt: Date.now() }
      );

    case "sendOffer": {
      const next = update(state, action.id, (p) =>
        stamp(
          {
            ...p,
            offer: {
              ...action.terms,
              message: action.message,
              sentAt: Date.now(),
              round: (p.offer?.round ?? 0) + 1,
            },
            sentBackNote: undefined,
          },
          "offer_sent"
        )
      );
      // The offer lands in the thread too, so the conversation reads whole.
      return {
        ...next,
        messages: [...next.messages, message(action.id, "staff", action.message)],
      };
    }

    case "acceptOffer": {
      // Accepting is the organizer's step; sign-off is Grab's, so it queues
      // for internal approval at once.
      const at = Date.now();
      return update(state, action.id, (p) =>
        p.status === "offer_sent"
          ? stamp(stamp(p, "offer_accepted", at), "pending_approval", at)
          : p
      );
    }

    case "counterOffer": {
      const next = update(state, action.id, (p) =>
        p.status === "offer_sent"
          ? stamp(
              {
                ...p,
                counter: { changes: action.changes, message: action.message, at: Date.now() },
              },
              "organizer_countered"
            )
          : p
      );
      const note = [
        action.changes.length ? `Proposed changes: ${action.changes.join(", ")}.` : "",
        action.message,
      ]
        .filter(Boolean)
        .join("\n\n");
      return note
        ? { ...next, messages: [...next.messages, message(action.id, "organizer", note)] }
        : next;
    }

    case "approve":
      return update(state, action.id, (p) =>
        p.status === "pending_approval"
          ? stamp({ ...p, agreement: action.agreement }, "approved")
          : p
      );

    case "sendBack":
      return update(state, action.id, (p) =>
        p.status === "pending_approval"
          ? stamp({ ...p, sentBackNote: action.note || "Sent back by approver" }, "in_review")
          : p
      );

    case "editAgreement":
      return update(state, action.id, (p) =>
        p.agreement && !p.agreement.sentAt
          ? // An edit after review needs another read before it can go out.
            { ...p, agreement: { ...p.agreement, sections: action.sections, reviewedAt: undefined } }
          : p
      );

    case "attachAgreement":
      return update(state, action.id, (p) =>
        p.agreement && !p.agreement.sentAt
          ? { ...p, agreement: { ...p.agreement, file: action.file, reviewedAt: Date.now() } }
          : p
      );

    case "markAgreementReviewed":
      return update(state, action.id, (p) =>
        p.agreement ? { ...p, agreement: { ...p.agreement, reviewedAt: Date.now() } } : p
      );

    case "sendAgreement":
      return update(state, action.id, (p) =>
        p.agreement?.reviewedAt && p.status === "approved"
          ? stamp({ ...p, agreement: { ...p.agreement, sentAt: Date.now() } }, "agreement_sent")
          : p
      );

    case "signAgreement":
      return update(state, action.id, (p) =>
        p.agreement && p.status === "agreement_sent"
          ? stamp(
              {
                ...p,
                agreement: { ...p.agreement, signedAt: Date.now(), signedBy: action.name.trim() },
              },
              "signed"
            )
          : p
      );

    case "saveResults": {
      const p = state.proposals.find((x) => x.id === action.id);
      if (!p || p.status !== "signed") return state;
      const deal = dealFromResults(p, action.results);
      const next = update(state, action.id, (x) => ({
        ...x,
        results: { ...action.results, enteredAt: Date.now() },
      }));
      return {
        ...next,
        pastDeals: [...state.pastDeals.filter((d) => d.id !== deal.id), deal],
      };
    }

    case "setBudget":
      return { ...state, budget: Math.max(0, action.budget) };

    case "sendMessage":
      return {
        ...state,
        messages: [...state.messages, message(action.proposalId, action.from, action.text)],
      };

    default:
      return state;
  }
}

interface ProposalContextValue extends State {
  dispatch: Dispatch<Action>;
}

export const ProposalContext = createContext<ProposalContextValue | null>(null);

export { DEFAULT_SCORING };

export function useProposals() {
  const ctx = useContext(ProposalContext);
  if (!ctx) throw new Error("useProposals must be used inside ProposalProvider");
  return ctx;
}
