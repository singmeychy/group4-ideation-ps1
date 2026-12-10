import type { Proposal, ProposalStatus } from "../types/proposal";

export type StatusTone = "brand" | "warn" | "info" | "danger" | "muted";

export interface StatusView {
  label: string;
  tone: StatusTone;
}

/** How Grab's partnership team sees a proposal's state. */
export const staffStatus: Record<ProposalStatus, StatusView> = {
  submitted: { label: "New", tone: "warn" },
  in_review: { label: "In review · Reviewing", tone: "info" },
  organizer_countered: { label: "In review · Reviewing", tone: "info" },
  offer_sent: { label: "In review · Waiting on organizer", tone: "info" },
  offer_accepted: { label: "In review · Grab approval", tone: "info" },
  pending_approval: { label: "In review · Grab approval", tone: "info" },
  approved: { label: "In review · Agreement", tone: "info" },
  agreement_sent: { label: "In review · Agreement", tone: "info" },
  signed: { label: "Signed", tone: "brand" },
  declined: { label: "Declined", tone: "muted" },
};

/**
 * The same state, worded for the organizer. Internal approval is Grab's own
 * business, so pending_approval and approved both read "Grab is finalising".
 */
export const organizerStatus: Record<ProposalStatus, StatusView> = {
  submitted: { label: "Submitted", tone: "muted" },
  in_review: { label: "Under review", tone: "info" },
  organizer_countered: { label: "Reviewing your changes", tone: "info" },
  offer_sent: { label: "Offer received", tone: "warn" },
  offer_accepted: { label: "Grab is finalising", tone: "info" },
  pending_approval: { label: "Grab is finalising", tone: "info" },
  approved: { label: "Grab is finalising", tone: "info" },
  agreement_sent: { label: "Ready to sign", tone: "warn" },
  signed: { label: "Signed", tone: "brand" },
  declined: { label: "Not selected", tone: "muted" },
};

/**
 * The queue's three-way status: New until someone opens it, Closed once it
 * is signed or declined, and In review for everything in between.
 */
export type QueueStage = "new" | "review" | "closed";

export function queueStage(s: ProposalStatus): QueueStage {
  if (s === "submitted") return "new";
  if (s === "signed" || s === "declined") return "closed";
  return "review";
}

export const QUEUE_STAGES: Record<QueueStage, StatusView> = {
  new: { label: "New", tone: "warn" },
  review: { label: "In review", tone: "info" },
  closed: { label: "Closed", tone: "muted" },
};

/** Waiting on the partnership team to review and make an offer. */
export const REVIEW_QUEUE: ProposalStatus[] = ["submitted", "in_review", "organizer_countered"];
export const inReview = (s: ProposalStatus) => REVIEW_QUEUE.includes(s);

/** Grab has said yes internally — the value is committed. */
export const COMMITTED: ProposalStatus[] = ["approved", "agreement_sent", "signed"];
export const isCommitted = (s: ProposalStatus) => COMMITTED.includes(s);

/** When the proposal first reached a status, if it has. */
export const reachedAt = (p: Proposal, status: ProposalStatus): number | undefined =>
  p.history.find((h) => h.status === status)?.at;

/* --------------------------------------------------------------- Organizer
 * Six stages the organizer can see, in order. Internal approval is folded
 * into "Finalising" so it never shows as a step of its own.
 */

export const ORGANIZER_STAGES = [
  "Submitted",
  "In review",
  "Offer",
  "Finalising",
  "Agreement",
  "Signed",
];

export interface StageProgress {
  /** How many stages are complete or current (1–6). */
  reached: number;
  /** What the organizer is waiting on, or needs to do. */
  caption: string;
  /** The organizer has something to do. */
  action: boolean;
  /** A closed proposal stops advancing. */
  closed: boolean;
}

export function organizerProgress(status: ProposalStatus): StageProgress {
  switch (status) {
    case "submitted":
      return { reached: 1, caption: "Grab has your proposal", action: false, closed: false };
    case "in_review":
      return { reached: 2, caption: "Grab is reviewing your proposal", action: false, closed: false };
    case "organizer_countered":
      return { reached: 2, caption: "Grab is looking at your changes", action: false, closed: false };
    case "offer_sent":
      return { reached: 3, caption: "Grab sent you an offer — review it", action: true, closed: false };
    case "offer_accepted":
    case "pending_approval":
    case "approved":
      return { reached: 4, caption: "You accepted — Grab is finalising", action: false, closed: false };
    case "agreement_sent":
      return { reached: 5, caption: "Your agreement is ready to sign", action: true, closed: false };
    case "signed":
      return { reached: 6, caption: "Signed — you're partners", action: false, closed: false };
    case "declined":
      return { reached: 2, caption: "Not selected this time", action: false, closed: true };
  }
}
