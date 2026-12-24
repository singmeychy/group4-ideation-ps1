import { useCallback, useEffect, useReducer, useState, type ReactNode } from "react";
import {
  ProposalContext,
  isDemoProposal,
  mockMessages,
  reducer,
} from "@/store/proposalStore";
import { fetchMessages, postMessage } from "@/features/messages/messagesApi";
import { fetchProposals } from "@/features/proposals/proposalsApi";
import type { Role } from "@/features/auth/roles";
import { mockProposals } from "@/data/mockProposal";
import { PAST_DEALS } from "@/data/pastDeals";
import { DEFAULT_SCORING } from "@/shared/domain/scoring";
import type { Message, Sender } from "@/types/message";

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

/**
 * How often an open tab asks for news. The API allows 120 requests a minute
 * per address, and an office shares one address, so this stays well under.
 */
const MESSAGES_EVERY = 5_000;
const PROPOSALS_EVERY = 30_000;

interface Props {
  /** Who is signed in, or null at the door — nothing is fetched until then. */
  role: Role | null;
  children: ReactNode;
}

export function ProposalProvider({ role, children }: Props) {
  const [state, dispatch] = useReducer(reducer, {
    proposals: mockProposals,
    messages: initialMessages,
    scoring: DEFAULT_SCORING,
    pastDeals: PAST_DEALS,
    budget: 3000,
  });
  const [syncFailed, setSyncFailed] = useState(false);

  useEffect(() => {
    if (!role) return;
    let live = true;

    async function syncMessages() {
      // A tab nobody is looking at catches up when it is looked at again.
      if (document.hidden) return;
      try {
        const messages = await fetchMessages();
        if (!live) return;
        dispatch({ type: "receiveMessages", messages });
        setSyncFailed(false);
      } catch {
        if (live) setSyncFailed(true);
      }
    }

    async function syncProposals() {
      if (document.hidden) return;
      try {
        const proposals = await fetchProposals(role!);
        if (live) dispatch({ type: "receiveProposals", proposals });
      } catch {
        if (live) setSyncFailed(true);
      }
    }

    function syncAll() {
      void syncProposals();
      void syncMessages();
    }

    syncAll();
    const messageTimer = setInterval(() => void syncMessages(), MESSAGES_EVERY);
    const proposalTimer = setInterval(() => void syncProposals(), PROPOSALS_EVERY);
    document.addEventListener("visibilitychange", syncAll);
    return () => {
      live = false;
      clearInterval(messageTimer);
      clearInterval(proposalTimer);
      document.removeEventListener("visibilitychange", syncAll);
      dispatch({ type: "signedOut" });
    };
  }, [role]);

  const sendMessage = useCallback(async (threadId: string, from: Sender, text: string) => {
    if (isDemoProposal(threadId)) {
      dispatch({ type: "sendMessage", proposalId: threadId, from, text });
      return;
    }
    dispatch({ type: "receiveMessages", messages: [await postMessage(threadId, text)] });
  }, []);

  return (
    <ProposalContext.Provider value={{ ...state, dispatch, sendMessage, syncFailed }}>
      {children}
    </ProposalContext.Provider>
  );
}
