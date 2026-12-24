export type Sender = "organizer" | "staff";

export interface Message {
  id: string;
  proposalId: string;
  from: Sender;
  text: string;
  time: number; // Date.now()
}