import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react";
import type { Proposal, ProposalStatus, Scores } from "../types/proposal";
import type { Message, Sender } from "../types/message";
import { mockProposals } from "../data/mockProposal";

const now = Date.now();
const mockMessages: Message[] = [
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
}

type Action =
  | { type: "add"; proposal: Proposal }
  | { type: "setStatus"; id: string; status: ProposalStatus }
  | { type: "setScores"; id: string; scores: Scores }
  | { type: "sendMessage"; proposalId: string; from: Sender; text: string }
  | { type: "claimPromo"; id: string }
  | { type: "redeemPromo"; id: string };

function reducer(state: State, action: Action): State {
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
        case "claimPromo":
      return {
        ...state,
        proposals: state.proposals.map((p) => {
          if (p.id !== action.id || p.promo) return p;
          const code =
            "GRAB" +
            p.eventName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
          return {
            ...p,
            promo: {
              code,
              discount: "30% off, up to $2",
              quantity: p.audienceSize,
              redeemed: 0,
            },
          };
        }),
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
  dispatch: Dispatch<Action>;
}

const ProposalContext = createContext<ProposalContextValue | null>(null);

export function ProposalProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    proposals: mockProposals,
    messages: mockMessages,
  });
  return (
    <ProposalContext.Provider value={{ ...state, dispatch }}>
      {children}
    </ProposalContext.Provider>
  );
}

export function useProposals() {
  const ctx = useContext(ProposalContext);
  if (!ctx) throw new Error("useProposals must be used inside ProposalProvider");
  return ctx;
}