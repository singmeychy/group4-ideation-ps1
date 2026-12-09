import { useProposals } from "../context/proposalStore";
import type { Message } from "../types/message";
import { formatDates } from "./dates";

export const GENERAL_THREAD = "general";

export interface Thread {
  id: string;
  title: string;
  subtitle: string;
  last?: Message;
  count: number;
  /** True when the other party spoke last, so this side owes a reply. */
  awaitingMe: boolean;
}

const byRecency = (a: Thread, b: Thread) =>
  (b.last?.time ?? 0) - (a.last?.time ?? 0);

/** Builds one thread view from the messages belonging to a conversation. */
function build(
  messages: Message[],
  id: string,
  title: string,
  subtitle: string,
  theirSide: Message["from"]
): Thread {
  const thread = messages.filter((m) => m.proposalId === id);
  const last = thread[thread.length - 1];
  return {
    id,
    title,
    subtitle,
    last,
    count: thread.length,
    awaitingMe: last?.from === theirSide,
  };
}

/**
 * Every conversation the partnership team has: the general inbox plus one
 * thread per proposal. Sorted by most recent activity.
 */
export function useThreads(): Thread[] {
  const { proposals, messages } = useProposals();

  return [
    build(
      messages,
      GENERAL_THREAD,
      "General inquiries",
      "Organizers who haven't applied yet",
      "organizer"
    ),
    ...proposals.map((p) =>
      build(messages, p.id, p.eventName, p.contactEmail, "organizer")
    ),
  ].sort(byRecency);
}

/**
 * The conversations an organizer can open: one per proposal they submitted,
 * most recent first, with the general inbox last.
 */
export function useOrganizerThreads(): Thread[] {
  const { proposals, messages } = useProposals();

  const mine = proposals
    .filter((p) => p.isMine)
    .map((p) =>
      build(messages, p.id, p.eventName, `${formatDates(p.date, p.endDate)} · ${p.location}`, "staff")
    )
    .sort(byRecency);

  return [
    ...mine,
    build(
      messages,
      GENERAL_THREAD,
      "Grab Partnership Team",
      "General questions",
      "staff"
    ),
  ];
}
