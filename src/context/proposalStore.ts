import { createContext, useContext, type Dispatch } from "react";
import type { Promo, Proposal, ProposalStatus, Scores } from "../types/proposal";
import type { Message, Sender } from "../types/message";
import { DEFAULT_SCORING, type ScoringConfig } from "../lib/scoring";

const now = Date.now();
export const mockMessages: Message[] = [
    {
    id: "m0",
    proposalId: "general",
    from: "staff",
    text: "Hi! Have a question about partnering with Grab for your event? Ask us here.",
    time: now - 1000 * 60 * 60 * 24,
  },

  {
    id: "m1",
    proposalId: "p1",
    from: "staff",
    text: "Hi! Thanks for your proposal. Could you share the expected attendee count per day?",
    time: now - 1000 * 60 * 60 * 3,
  },
  {
    id: "m2",
    proposalId: "p1",
    from: "organizer",
    text: "About 1,200 across two days, mostly final-year students.",
    time: now - 1000 * 60 * 60 * 2,
  },
  {
    id: "m3",
    proposalId: "p1",
    from: "staff",
    text: "Great. We'd like to discuss a booth near the main entrance.",
    time: now - 1000 * 60 * 30,
  },
];

interface State {
  proposals: Proposal[];
  messages: Message[];
  /** The model the team scores against — admin-owned, not hard-coded. */
  scoring: ScoringConfig;
}

type Action =
  | { type: "add"; proposal: Proposal }
  | { type: "setStatus"; id: string; status: ProposalStatus }
  | { type: "setScores"; id: string; scores: Scores }
  | { type: "sendMessage"; proposalId: string; from: Sender; text: string }
  | { type: "markDeckRead"; id: string }
  | { type: "setScoring"; scoring: ScoringConfig }
  /** Staff issues the codes once a proposal is approved. */
  | { type: "issuePromo"; id: string; promo: PromoDraft }
  | { type: "updatePromo"; id: string; promo: PromoDraft }
  | { type: "revokePromo"; id: string }
  | { type: "redeemPromo"; id: string };

/** What an admin fills in; redemptions are counted, never typed. */
export type PromoDraft = Omit<Promo, "redeemed" | "issuedAt">;

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "add":
      return { ...state, proposals: [action.proposal, ...state.proposals] };
    case "setStatus":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id ? { ...p, status: action.status } : p
        ),
      };
    case "setScores":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id ? { ...p, scores: action.scores } : p
        ),
      };
    case "setScoring":
      return { ...state, scoring: action.scoring };
    case "markDeckRead":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id && !p.deckReadAt ? { ...p, deckReadAt: Date.now() } : p
        ),
      };
    case "issuePromo":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          // Only an approved proposal can carry codes, and only once.
          p.id === action.id && p.status === "approved" && !p.promo
            ? {
                ...p,
                promo: {
                  ...action.promo,
                  code: action.promo.code.trim().toUpperCase(),
                  redeemed: 0,
                  issuedAt: Date.now(),
                },
              }
            : p
        ),
      };
    case "updatePromo":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id && p.promo
            ? {
                ...p,
                // Redemptions already made are history and are never edited.
                promo: {
                  ...p.promo,
                  ...action.promo,
                  code: action.promo.code.trim().toUpperCase(),
                  quantity: Math.max(action.promo.quantity, p.promo.redeemed),
                },
              }
            : p
        ),
      };
    case "revokePromo":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id ? { ...p, promo: undefined } : p
        ),
      };
    case "redeemPromo":
      return {
        ...state,
        proposals: state.proposals.map((p) =>
          p.id === action.id && p.promo && p.promo.redeemed < p.promo.quantity
            ? { ...p, promo: { ...p.promo, redeemed: p.promo.redeemed + 1 } }
            : p
        ),
      };
    case "sendMessage":
      return {
        ...state,
        messages: [
          ...state.messages,
          {
            id: `m${Date.now()}`,
            proposalId: action.proposalId,
            from: action.from,
            text: action.text,
            time: Date.now(),
          },
        ],
      };
    default:
      return state;
  }
}

interface ProposalContextValue {
  proposals: Proposal[];
  messages: Message[];
  scoring: ScoringConfig;
  dispatch: Dispatch<Action>;
}

export const ProposalContext = createContext<ProposalContextValue | null>(null);

export { DEFAULT_SCORING };

export function useProposals() {
  const ctx = useContext(ProposalContext);
  if (!ctx) throw new Error("useProposals must be used inside ProposalProvider");
  return ctx;
}
