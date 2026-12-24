import { useProposals } from "@/store/proposalStore";
import type { Message } from "@/types/message";
import { formatDates } from "@/shared/format/dates";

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

  // Every thread here is with Grab, so the title says what it is ABOUT.
  // Naming one thread after a team and another after an event reads as if
  // the event were the other party.
  const mine = proposals
    .filter((p) => p.isMine)
    .map((p) =>
      build(
        messages,
        p.id,
        p.eventName,
        `Your application · ${formatDates(p.date, p.endDate)}`,
        "staff"
      )
    )
    .sort(byRecency);

  // The general inbox is for people who have not applied yet. Once there is
  // an application, that application IS the conversation with Grab, so a
  // second row would only ask the organizer to choose where to write.
  // It stays if they actually used it before applying.
  const general = build(
    messages,
    GENERAL_THREAD,
    "General questions",
    "Anything not about an application",
    "staff"
  );
  const usedGeneral = messages.some(
    (m) => m.proposalId === GENERAL_THREAD && m.from === "organizer"
  );

  return mine.length === 0 || usedGeneral ? [...mine, general] : mine;
}
