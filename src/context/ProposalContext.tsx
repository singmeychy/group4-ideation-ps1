import { useReducer, type ReactNode } from "react";
import { ProposalContext, mockMessages, reducer } from "./proposalStore";
import { mockProposals } from "../data/mockProposal";
import { DEFAULT_SCORING } from "../lib/scoring";

export function ProposalProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    proposals: mockProposals,
    messages: mockMessages,
    scoring: DEFAULT_SCORING,
  });
  return (
    <ProposalContext.Provider value={{ ...state, dispatch }}>
      {children}
    </ProposalContext.Provider>
  );
}
