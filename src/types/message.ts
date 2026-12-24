export type Sender = "organizer" | "staff";

export interface Message {
  id: string;
  /**
   * The thread: a proposal's id, or a general one. An organizer has a single
   * `general`; staff see one per organizer, `general:<organizerId>`.
   */
  proposalId: string;
  /** Who a general thread is with. Staff only. */
  organizer?: { name: string; email: string };
  from: Sender;
  text: string;
  time: number; // Date.now()
}