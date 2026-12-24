import { useReducer, type ReactNode } from "react";
import { ProposalContext, mockMessages, reducer } from "@/store/proposalStore";
import { mockProposals } from "@/data/mockProposal";
import { PAST_DEALS } from "@/data/pastDeals";
import { DEFAULT_SCORING } from "@/shared/domain/scoring";
import type { Message } from "@/types/message";

/**
 * Seeded offers and counters belong in their threads too, so a conversation
 * opened mid-demo reads as the deal actually went.
 */
const seededMessages: Message[] = mockProposals.flatMap((p) => {
  const out: Message[] = [];
  if (p.offer) {
    out.push({
      id: `seed-offer-${p.id}`,
      proposalId: p.id,
      from: "staff",
      text: p.offer.message,
      time: p.offer.sentAt,
    });
  }
  if (p.counter) {
    out.push({
      id: `seed-counter-${p.id}`,
      proposalId: p.id,
      from: "organizer",
      text: `Proposed changes: ${p.counter.changes.join(", ")}.\n\n${p.counter.message}`,
      time: p.counter.at,
    });
  }
  return out;
});

const initialMessages = [...mockMessages, ...seededMessages].sort((a, b) => a.time - b.time);

export function ProposalProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    proposals: mockProposals,
    messages: initialMessages,
    scoring: DEFAULT_SCORING,
    pastDeals: PAST_DEALS,
    budget: 3000,
  });
  return (
    <ProposalContext.Provider value={{ ...state, dispatch }}>
      {children}
    </ProposalContext.Provider>
  );
}
